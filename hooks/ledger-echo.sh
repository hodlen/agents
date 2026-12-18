#!/usr/bin/env bash
# Remind after a ledger edit and once at Stop if this turn's edit went unreported.
set -euo pipefail

FORMAT='- <add|change|retire> <id>: <one-line text>'
NONE='No agreement updates.'

input=$(cat)
field() { printf '%s' "$input" | jq -r "$1 // empty" 2>/dev/null || true; }
root="${XDG_STATE_HOME:-$HOME/.local/state}/agents"
[[ -d "$root" ]] || exit 0
root=$(cd "$root" && pwd -P)

if [[ "$(field .hook_event_name)" == Stop ]]; then
  [[ "$(field .stop_hook_active)" == true ]] && exit 0
  message=$(field .last_assistant_message)
  [[ -n "$message" ]] || exit 0   # the host did not say what the agent wrote
  grep -Ei '\b(add|change|retire)[[:space:]]+`?[a-z0-9][a-z0-9._-]*`?[[:space:]]*:|\bno agreements?\b' <<< "$message" >/dev/null && exit 0
  id=$(field '.turn_id // .prompt_id')
  transcript=$(field .transcript_path)
  [[ -n "$id" && -f "$transcript" && -r "$transcript" ]] || exit 0
  # Parse only lines mentioning this turn. Codex records completed changes, Claude records edit results.
  written=$(jq -Rr --arg id "$id" '
    select(contains($id)) | fromjson?
    | if .type == "event_msg" then
        .payload | select(.type == "item_completed" and .turn_id == $id)
        | .item | select(.type == "FileChange" and .status == "completed")
        | .changes | (keys[], .[].move_path // empty)
      elif .type == "user" and .promptId == $id then
        .toolUseResult | objects | select(.structuredPatch | type == "array") | .filePath
      else empty end' "$transcript") || exit 0
else
  written=$( { field .tool_input.file_path; field .tool_input.command | sed -nE 's/^\*\*\* (Add|Update|Delete) File: //p; s/^\*\*\* Move to: //p'; } )
fi

cwd=$(field .cwd)
contract=""
while IFS= read -r path; do
  [[ "${path##*/}" == CONTRACT.md ]] || continue
  path=${path/#\~/$HOME}; [[ "$path" == /* ]] || path="$cwd/$path"
  dir=$(cd "$(dirname "$path")" 2>/dev/null && pwd -P) || continue
  [[ "$dir/" == "$root"/* ]] && { contract="$dir/CONTRACT.md"; break; }
done <<< "$written"
[[ -n "$contract" ]] || exit 0

jq -nc --arg reason "[REQUIRED] You just edited the ledger contract $contract. Before ending your turn, list every added, changed, or retired agreement in your reply, each on its own line as
$FORMAT
If you only updated progress or status, write \"$NONE\" Only agreements the user stated or confirmed belong in the contract." '{decision: "block", reason: $reason}'
