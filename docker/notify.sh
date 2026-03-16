#!/bin/bash
# Hook script for Notification events.
# Writes notification info to .notification.txt in the working directory.
# Receives hook JSON on stdin.

INPUT=$(cat)
EVENT=$(echo "$INPUT" | jq -r '.hook_event_name // empty')

[ "$EVENT" != "Notification" ] && exit 0

TYPE=$(echo "$INPUT" | jq -r '.notification_type // empty')
MSG=$(echo "$INPUT" | jq -r '.message // empty')

LINE=""

case "$TYPE" in
  permission_prompt)
    LINE="${MSG:-Permission needed}"
    ;;
  *)
    exit 0
    ;;
esac

[ -z "$LINE" ] && exit 0

CWD=$(echo "$INPUT" | jq -r '.cwd // empty')
[ -z "$CWD" ] && CWD="."

echo "$LINE" > "$CWD/.notification.txt"

exit 0
