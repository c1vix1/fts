#!/bin/sh
set -e

cd /app

# Apply schema to the persistent SQLite database on first run (and on upgrades).
# --skip-generate: client is already generated at build time.
node node_modules/prisma/build/index.js db push --skip-generate --accept-data-loss

exec node server.js