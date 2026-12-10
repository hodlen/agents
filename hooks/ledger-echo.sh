#!/usr/bin/env bash
# A stateless reminder to echo agreement updates, in two layers. After an edit tool
# writes a ledger CONTRACT.md, require the echo. At Stop, if a contract changed within
# RECENT_MINUTES (shell and script writes included) and the final message neither
# echoes nor says "No agreement updates.", require it once more; the host's
# stop_hook_active keeps that to once. Both layers accept extra reminders.
set -euo pipefail

RECENT_MINUTES=${LEDGER_ECHO_MINUTES:-30}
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
  changed=$(find "$root" -name CONTRACT.md -type f -mmin -"$RECENT_MINUTES" | head -n 5)
  [[ -n "$changed" ]] || exit 0
  jq -nc --arg reason "A ledger contract changed in the last $RECENT_MINUTES minutes, and your reply echoes no agreement update:
$changed
Reply now with each added, changed, or retired agreement on its own line as
$FORMAT
or write \"$NONE\" if only progress or status changed." '{decision: "block", reason: $reason}'
  exit 0
fi

# PostToolUse: the files this edit wrote, from an edit tool's path or a Codex patch.
cwd=$(field .cwd)
written=$( { field .tool_input.file_path; field .tool_input.command | sed -nE 's/^\*\*\* (Add|Update|Delete) File: //p; s/^\*\*\* Move to: //p'; } )
contract=""
while IFS= read -r path; do
  [[ "$(basename "$path")" == CONTRACT.md ]] || continue
  path=${path/#\~/$HOME}; [[ "$path" == /* ]] || path="$cwd/$path"
  dir=$(cd "$(dirname "$path")" 2>/dev/null && pwd -P) || continue
  [[ "$dir/" == "$root"/* ]] && { contract="$dir/CONTRACT.md"; break; }
done <<< "$written"
[[ -n "$contract" ]] || exit 0

jq -nc --arg reason "[REQUIRED] You just edited the ledger contract $contract. Before ending your turn, list every added, changed, or retired agreement in your reply, each on its own line as
$FORMAT
If you only updated progress or status, write \"$NONE\" Only agreements the user stated or confirmed belong in the contract." '{decision: "block", reason: $reason}'
