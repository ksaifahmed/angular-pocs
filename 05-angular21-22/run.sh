#!/usr/bin/env bash
# Helper: run a command inside node:24-bookworm with app/ bind-mounted and node_modules in a named volume.
# Usage (Git Bash on Windows):  ./run.sh npx ng build
export PATH="/c/Users/SaifKhan/AppData/Local/Programs/DockerDesktop/resources/bin:$PATH"
HERE="$(cd "$(dirname "$0")" && pwd -W 2>/dev/null || pwd)"
MSYS_NO_PATHCONV=1 docker run --rm \
  -v "${HERE}/app:/app" \
  -v ng22-node-modules:/app/node_modules \
  -w /app -e NG_CLI_ANALYTICS=false -e CI=true \
  ${DOCKER_EXTRA:-} node:24-bookworm "$@"
