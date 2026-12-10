#!/usr/bin/env bash
# Counts the lines the agent itself writes through edit tools, so merges, rebases,
# and files written by other tools never count. At Stop, asks for /cleanup after
# enough churn and for a clean-room implementation after enough net source growth.
# /cleanup, typed or invoked, resets the count.
set -euo pipefail

THRESHOLD_LINES=${CLEANUP_GATE_LINES:-800}
CLEAN_ROOM_LINES=${CLEANUP_GATE_CLEAN_ROOM_LINES:-300}
INTERVAL_SECS=${CLEANUP_GATE_SECS:-7200}
STATE_TTL_DAYS=14

input=$(cat)
field() { printf '%s' "$input" | jq -r "$1 // empty" 2>/dev/null || true; }
[[ "$(field .stop_hook_active)" == true ]] && exit 0
session=$(field .session_id)
cwd=$(field .cwd)
[[ -n "$session" && -n "$cwd" && -d "$cwd" ]] || exit 0
top=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null) || exit 0
top=$(cd "$top" && pwd -P)

cache="${XDG_CACHE_HOME:-$HOME/.cache}/agents/cleanup-gate"
state="$cache/$session/$(printf '%s' "$top" | cksum | cut -d' ' -f1)"
mkdir -p "$state"
find "$cache" -mindepth 1 -maxdepth 1 -mtime +"$STATE_TTL_DAYS" -exec rm -rf {} + 2>/dev/null || true
events="$state/events"   # one line per written file: churn, net source lines, repo-relative path

rearm() { : > "$events"; rm -f "$state/last" "$state/clean-room"; }

# Lines a tool call added and removed, per file: "added<TAB>removed<TAB>path".
written() {
  case "$(field .tool_name)" in
    Edit | MultiEdit | Write)
      printf '%s' "$input" | jq -r '
        def lines: if . == null or . == "" then 0 else (split("\n") | length) - (if endswith("\n") then 1 else 0 end) end;
        .tool_input as $in | [.tool_response.structuredPatch[]?.lines[]?] as $patch
        | if ($patch | length) > 0 then [($patch | map(select(startswith("+"))) | length), ($patch | map(select(startswith("-"))) | length)]
          elif .tool_name == "Edit" then [($in.new_string | lines), ($in.old_string | lines)]
          elif .tool_name == "MultiEdit" then [([$in.edits[]?.new_string | lines] | add // 0), ([$in.edits[]?.old_string | lines] | add // 0)]
          else [($in.content | lines), 0] end
        | select($in.file_path) | [.[0], .[1], $in.file_path] | @tsv' ;;
    apply_patch)   # Codex: the patch text names each file before its lines
      field .tool_input.command | awk '
        /^\*\*\* (Add|Update|Delete) File: / || /^\*\*\* Move to: / { f = substr($0, index($0, ": ") + 2); seen[f] = 1; next }
        /^\*\*\*/ || /^@@/ { next }
        /^\+/ { add[f]++ } /^-/ { del[f]++ }
        END { for (f in seen) printf "%d\t%d\t%s\n", add[f], del[f], f }' ;;
  esac
}

case "$(field .hook_event_name)" in
  UserPromptSubmit)
    typed='(^|[[:space:]])[/$]cleanup([[:space:]]|$)'   # /cleanup in Claude Code, $cleanup in Codex
    [[ "$(field .prompt)" =~ $typed ]] && rearm
    exit 0 ;;
  PostToolUse)
    # The cleanup skill was invoked, or its instructions were read by a file read or a shell call.
    if [[ "$(field .tool_name)" == Skill && "$(field .tool_input.skill)" == *cleanup ]] ||
       [[ "$(field .tool_input.command)$(field .tool_input.file_path)" == *skills/cleanup/SKILL.md* ]]; then
      rearm; exit 0
    fi
    written | while IFS=$'\t' read -r added removed path; do
      [[ -n "$path" ]] || continue
      [[ "$path" == /* ]] || path="$cwd/$path"
      dir=$(cd "$(dirname "$path")" 2>/dev/null && pwd -P) || continue   # a deleted directory wrote nothing to keep
      [[ "$dir/" == "$top"/* ]] || continue                              # outside this repository
      rel="${dir#"$top"}/$(basename "$path")"; rel=${rel#/}
      git -C "$top" check-ignore -q -- "$rel" 2>/dev/null && continue   # caches, builds, scratch
      net=$((added - removed))
      case "$rel" in *.md | *.markdown | *.rst | *.adoc | *.lock | *-lock.json | *pnpm-lock.yaml) net=0 ;; esac
      printf '%d\t%d\t%s\n' "$((added + removed))" "$net" "$rel" >> "$events"
    done
    exit 0 ;;
  Stop) ;;
  *) exit 0 ;;
esac

[[ -s "$events" ]] || exit 0
read -r churn net < <(awk -F'\t' '{ c += $1; n += $2 } END { print c + 0, n + 0 }' "$events")
paths=$(cut -f3 "$events" | awk '!seen[$0]++' | tr '\n' ' ' | sed 's/ $//')
reason=""

now=$(date +%s)
last=$(cat "$state/last" 2>/dev/null || echo 0)
if (( churn >= THRESHOLD_LINES && now - last >= INTERVAL_SECS )); then
  printf '%s\n' "$now" > "$state/last"
  reason="This session changed $churn lines without a cleanup pass. Run \`/cleanup $paths\` now, then continue. The gate re-arms only after /cleanup runs."
fi
if (( net > CLEAN_ROOM_LINES )) && [[ ! -f "$state/clean-room" ]]; then
  : > "$state/clean-room"
  reason="${reason:+$reason }Source and test code written this session grew by $net net lines. Run a clean-room implementation of these changes using the simplify skill: $paths"
fi
[[ -n "$reason" ]] || exit 0
jq -nc --arg reason "$reason" '{decision: "block", reason: $reason}'
