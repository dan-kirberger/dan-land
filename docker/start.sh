#!/bin/sh
# Container start command. Runs as root (Unraid's "Use Tailscale" hook needs
# that), then drops to the `node` user for the app itself.
set -e

if [ "$(id -u)" = "0" ]; then
  # Only our own folder: /data also holds root-owned Tailscale state.
  mkdir -p "$CONFIG_DIR" \
    && chown -R node:node "$CONFIG_DIR" \
    && chmod 700 "$CONFIG_DIR" \
    || echo "WARNING: can't prepare $CONFIG_DIR, so saving settings will fail" >&2
  exec su-exec node node server.js
fi

exec node server.js
