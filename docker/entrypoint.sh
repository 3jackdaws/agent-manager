#!/bin/bash
set -e

# Fix permissions on mounted workspace so any user can access the files
if [ -d /home/claude ]; then
  chmod -R a+rwX /home/claude 2>/dev/null || true
fi

# Drop to claude user and exec the CMD
exec gosu claude "$@"
