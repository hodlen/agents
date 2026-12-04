#!/usr/bin/env bash
# SessionStart captures pre-edit state for the cleanup check.
# Stop also prompts for a clean-room implementation based on uncommitted code.
set -euo pipefail

THRESHOLD_LINES=${CLEANUP_GATE_LINES:-800}
INTERVAL_SECS=${CLEANUP_GATE_SECS:-7200}
STATE_TTL_DAYS=14

input=$(cat)
[[ "$input" == *'"stop_hook_active":true'* ]] && exit 0

field() { printf '%s' "$input" | jq -r --arg k "$1" '.[$k] // empty' 2>/dev/null || true; }
cwd=$(field cwd)
[[ -n "$cwd" && -d "$cwd" ]] && cd "$cwd"
session=$(field session_id)
transcript=$(field transcript_path)
[[ -n "$session" ]] || exit 0
git rev-parse --git-dir >/dev/null 2>&1 || exit 0
cd "$(git rev-parse --show-toplevel)"

root="$(git rev-parse --git-common-dir)/cleanup-gate"
wt=$(pwd | cksum | cut -d' ' -f1)
state="$root/$session/$wt"
mkdir -p "$root"
find "$root" -mindepth 1 -maxdepth 1 -mtime +"$STATE_TTL_DAYS" -exec rm -rf {} + 2>/dev/null || true

# Dangling commit capturing tracked dirt (no ref, no stash entry); HEAD when clean.
snapshot() { git stash create 2>/dev/null | grep . || git rev-parse HEAD; }
transcript_lines() { if [[ -f "$transcript" ]]; then wc -l < "$transcript"; else echo 0; fi; }
baseline() {
  mkdir -p "$state"
  printf '%s\n' "$1" > "$state/base"
  git ls-files --others --exclude-standard > "$state/untracked"
  transcript_lines > "$state/offset"
}

if [[ "$(field hook_event_name)" == SessionStart ]]; then
  [[ -f "$state/base" ]] || baseline "$(snapshot)"
  exit 0
fi

cleanup_reason() {
  local base pattern offset tracked new_files untracked_lines delta now last sha7
  if [[ ! -f "$state/base" ]]; then
    if [[ -d "$root/$session" ]]; then
      baseline "$(git rev-parse HEAD)"   # session entered or created this worktree: all its dirt is ours
      : > "$state/untracked"
    else
      baseline "$(snapshot)"; return 0   # new session: pre-existing dirt is not ours
    fi
  fi
  base=$(cat "$state/base")
  git cat-file -e "$base^{commit}" 2>/dev/null || { baseline "$(snapshot)"; return 0; }

  # Re-arm only on a host-written record of a /cleanup invocation after the last block.
  # Claude Code logs the Skill tool call or the typed command; Codex logs the skill
  # file being read (0.14x) or a skill input item (0.15x).
  if [[ "$transcript" == *"/.codex/"* ]]; then
    pattern='skills/cleanup/SKILL\.md|"type": ?"skill"[^}]*cleanup'
  else
    pattern='"skill": ?"cleanup"|<command-name>/cleanup</command-name>'
  fi
  offset=$(cat "$state/offset" 2>/dev/null || echo 0)
  # Drain the tail so an early match cannot cause SIGPIPE under pipefail.
  if [[ -f "$transcript" ]] && tail -n +"$((offset + 1))" "$transcript" | grep -E "$pattern" > /dev/null; then
    baseline "$(snapshot)"
    return 0
  fi

  tracked=$(git diff --numstat "$base" -- | awk '$1 != "-" {s+=$1} $2 != "-" {s+=$2} END {print s+0}')
  new_files=$(git ls-files --others --exclude-standard | grep -vxFf "$state/untracked" || true)
  untracked_lines=$(printf '%s\n' "$new_files" |
    while IFS= read -r f; do if [[ -f "$f" ]]; then wc -l < "$f"; fi; done | awk '{s+=$1} END {print s+0}')
  delta=$((tracked + untracked_lines))
  (( delta >= THRESHOLD_LINES )) || return 0

  now=$(date +%s)
  last=$(cat "$state/last" 2>/dev/null || echo 0)
  (( now - last >= INTERVAL_SECS )) || return 0
  printf '%s\n' "$now" > "$state/last"
  transcript_lines > "$state/offset"

  sha7=$(git rev-parse --short "$base")
  printf 'This session changed %s lines since %s without a cleanup pass. Run `/cleanup %s` now, then continue. The gate re-arms only after /cleanup runs.' "$delta" "$sha7" "$sha7"
}

clean_room_reason() {
  local head threshold=300 tracked untracked net path
  local -a exclusions=(':(exclude,icase)*.md' ':(exclude,icase)*.markdown' ':(exclude,icase)*.rst'
                       ':(exclude,icase)*.adoc' ':(exclude)*.lock' ':(exclude)*-lock.json'
                       ':(exclude,glob)**/pnpm-lock.yaml')
  head=$(git rev-parse --verify HEAD 2>/dev/null) || return 0

  tracked=$(git diff --numstat --no-renames --no-ext-diff --no-textconv "$head" -- "${exclusions[@]}" |
    awk '$1 != "-" && $2 != "-" { net += $1 - $2 } END { print net + 0 }') || return 0
  untracked=$(git ls-files --others --exclude-standard -z -- "${exclusions[@]}" |
    while IFS= read -r -d '' path; do
      if [[ -f "$path" && ! -L "$path" ]]; then
        printf './%s\0' "$path"
      fi
    done |
    xargs -0 sh -c 'grep -Il --null "^" "$@" || [ "$?" -eq 1 ]' sh /dev/null |
    xargs -0 awk 'END { print NR }' /dev/null |
    awk '{ lines += $1 } END { print lines + 0 }') || return 0
  net=$((tracked + untracked))
  if (( net <= threshold )); then
    : > "$state/clean-room-head"
    return 0
  fi
  [[ $(cat "$state/clean-room-head" 2>/dev/null || true) != "$head" ]] || return 0
  printf '%s\n' "$head" > "$state/clean-room-head"
  printf 'Uncommitted source and test code grew by %s net lines against HEAD. Run a clean-room implementation for the uncommitted changes using the simplify skill.' "$net"
}

reason=$(set -e; cleanup_reason)
clean_room=$(set -e; clean_room_reason)
if [[ -n "$clean_room" ]]; then
  reason="${reason:+$reason }$clean_room"
fi
[[ -n "$reason" ]] || exit 0
jq -nc --arg reason "$reason" '{decision: "block", reason: $reason}'
