#!/bin/bash
# Hook script for TaskCompleted events.
# Writes the latest completed task to ./status.txt.
# Receives hook JSON on stdin.

INPUT=$(cat)
EVENT=$(echo "$INPUT" | jq -r '.hook_event_name // empty')

LINE=""

case "$EVENT" in
  TaskCompleted)
    SUBJ=$(echo "$INPUT" | jq -r '.task_subject // empty')
    if [ -n "$SUBJ" ]; then
      LINE="Completed: $SUBJ"
    else
      LINE="Task completed"
    fi
    ;;
  # PostToolUse)
  #   TOOL=$(echo "$INPUT" | jq -r '.tool_name // empty')
  #   [ -z "$TOOL" ] && exit 0
  #
  #   case "$TOOL" in
  #     Bash)
  #       DESC=$(echo "$INPUT" | jq -r '.tool_input.command // empty' | head -c 80)
  #       LINE="Running: $DESC"
  #       ;;
  #     Write)
  #       FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' | xargs basename 2>/dev/null)
  #       LINE="Wrote $FILE"
  #       ;;
  #     Edit)
  #       FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' | xargs basename 2>/dev/null)
  #       LINE="Edited $FILE"
  #       ;;
  #     Read)
  #       FILE=$(echo "$INPUT" | jq -r '.tool_input.file_path // empty' | xargs basename 2>/dev/null)
  #       LINE="Reading $FILE"
  #       ;;
  #     Glob)
  #       PAT=$(echo "$INPUT" | jq -r '.tool_input.pattern // empty')
  #       LINE="Searching for $PAT"
  #       ;;
  #     Grep)
  #       PAT=$(echo "$INPUT" | jq -r '.tool_input.pattern // empty' | head -c 60)
  #       LINE="Grep: $PAT"
  #       ;;
  #     Agent)
  #       DESC=$(echo "$INPUT" | jq -r '.tool_input.description // .tool_input.prompt // empty' | head -c 60)
  #       LINE="Agent: $DESC"
  #       ;;
  #     WebFetch|WebSearch)
  #       LINE="Searching the web"
  #       ;;
  #     *)
  #       LINE="$TOOL"
  #       ;;
  #   esac
  #   ;;
  *)
    exit 0
    ;;
esac

[ -z "$LINE" ] && exit 0

CWD=$(echo "$INPUT" | jq -r '.cwd // empty')
[ -z "$CWD" ] && CWD="."

echo "$LINE" > "$CWD/status.txt"

exit 0
