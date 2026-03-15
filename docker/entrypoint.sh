#!/bin/bash
set -e

# Fix permissions on mounted workspace so any user can access the files
if [ -d /home/claude ]; then
  chmod -R a+rwX /home/claude 2>/dev/null || true
fi
if [ -d /home/ollama ]; then
  chmod -R a+rwX /home/ollama 2>/dev/null || true
fi

MODE="${CONTAINER_MODE:-claude}"

case "$MODE" in
  ollama)
    exec gosu ollama "$@"
    ;;
  claude|*)
    exec gosu claude "$@"
    ;;
esac
