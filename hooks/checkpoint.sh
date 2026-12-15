#!/usr/bin/env bash
# At Stop, remind Main about work done through edit tools since the last checkpoint.
set -euo pipefail

THRESHOLD_LINES=${CHECKPOINT_LINES:-800}
INTERVAL_SECS=${CHECKPOINT_SECS:-7200}
STATE_TTL_DAYS=14

input=$(cat)
field() { printf '%s' "$input" | jq -r "$1 // empty" 2>/dev/null || true; }
[[ "$(field .stop_hook_active)" == true ]] && exit 0
session=$(field .session_id)
cwd=$(field .cwd)
[[ -n "$session" && -n "$cwd" && -d "$cwd" ]] || exit 0
top=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null) || exit 0
top=$(cd "$top" && pwd -P)

cache="${XDG_CACHE_HOME:-$HOME/.cache}/agents/checkpoint"
state="$cache/$session/$(printf '%s' "$top" | cksum | cut -d' ' -f1)"
mkdir -p "$state"
find "$cache" -mindepth 1 -maxdepth 1 -mtime +"$STATE_TTL_DAYS" -exec rm -rf {} + 2>/dev/null || true
events="$state/events"

rearm() { : > "$events"; rm -f "$state/last"; }

# Count additions and deletions per file.
written() {
  case "$(field .tool_name)" in
    Edit | MultiEdit | Write)
      printf '%s' "$input" | jq -r '
        def lines: if . == null or . == "" then 0 else (split("\n") | length) - (if endswith("\n") then 1 else 0 end) end;
        .tool_input as $in | [.tool_response.structuredPatch[]?.lines[]?] as $patch
        | if ($patch | length) > 0 then ($patch | map(select(startswith("+") or startswith("-"))) | length)
          elif .tool_name == "Edit" then ($in.new_string | lines) + ($in.old_string | lines)
          elif .tool_name == "MultiEdit" then ([$in.edits[]? | (.new_string | lines) + (.old_string | lines)] | add // 0)
          else ($in.content | lines) end
        | select($in.file_path) | [., $in.file_path] | @tsv' ;;
    apply_patch)   # Codex: the patch text names each file before its lines
      field .tool_input.command | awk '
        /^\*\*\* (Add|Update|Delete) File: / || /^\*\*\* Move to: / { f = substr($0, index($0, ": ") + 2); next }
        /^\*\*\*/ || /^@@/ { next }
        /^[+-]/ { changed[f]++ }
        END { for (f in changed) printf "%d\t%s\n", changed[f], f }' ;;
  esac
}

case "$(field .hook_event_name)" in
  UserPromptSubmit)
    typed='^[[:space:]]*[/$]checkpoint([[:space:]]|$)'   # /checkpoint in Claude Code, $checkpoint in Codex
    [[ "$(field .prompt)" =~ $typed ]] && rearm
    exit 0 ;;
  PostToolUse)
    if [[ "$(field .tool_name)" == Skill && "$(field .tool_input.skill)" == checkpoint ]]; then
      rearm
      exit 0
    fi
    written | while IFS=$'\t' read -r count path; do
      [[ -n "$path" ]] || continue
      [[ "$path" == /* ]] || path="$cwd/$path"
      dir=$(cd "$(dirname "$path")" 2>/dev/null && pwd -P) || continue   # a deleted directory wrote nothing to keep
      [[ "$dir/" == "$top"/* ]] || continue                              # outside this repository
      rel="${dir#"$top"}/$(basename "$path")"; rel=${rel#/}
      git -C "$top" check-ignore -q -- "$rel" 2>/dev/null && continue   # caches, builds, scratch
      printf '%d\t%s\n' "$count" "$rel" >> "$events"
    done
    exit 0 ;;
  Stop) ;;
  *) exit 0 ;;
esac

[[ -s "$events" ]] || exit 0
churn=$(awk '{ total += $1 } END { print total + 0 }' "$events")
(( churn >= THRESHOLD_LINES )) || exit 0
now=$(date +%s)
last=$(cat "$state/last" 2>/dev/null || echo 0)
(( now - last >= INTERVAL_SECS )) || exit 0

printf '%s\n' "$now" > "$state/last"
paths=$(cut -f2- "$events" | awk '!seen[$0]++' | tr '\n' ' ' | sed 's/ $//')
reason="This session changed $churn lines since the last checkpoint. Run \`/checkpoint $paths\` now for uncommitted changes only. Keep the full delivery review in scope."
jq -nc --arg reason "$reason" '{decision: "block", reason: $reason}'
