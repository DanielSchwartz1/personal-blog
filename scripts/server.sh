#!/usr/bin/env bash
# Local preview server without needing npm in your PATH.
#
#   ./scripts/server.sh start     published + draft posts, in the background
#   ./scripts/server.sh stop      stop it
#   ./scripts/server.sh status    is it running?
#   ./scripts/server.sh logs      follow its output
#
# Node is installed with nvm (~/.nvm), which only your interactive bash loads;
# this script loads it itself.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-4321}"

load_node() {
  command -v node >/dev/null 2>&1 && return 0
  export NVM_DIR="${NVM_DIR:-$HOME/.nvm}"
  # shellcheck disable=SC1091
  [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"
  command -v node >/dev/null 2>&1 || {
    echo "node not found: install it with nvm, or set NVM_DIR" >&2
    exit 1
  }
}

astro() { node node_modules/astro/bin/astro.mjs "$@"; }

case "${1:-}" in
  start)
    load_node
    SHOW_DRAFTS=1 astro dev --background --host 0.0.0.0 --port "$PORT"
    ;;
  stop)
    if command -v node >/dev/null 2>&1 || load_node 2>/dev/null; then
      astro dev stop || true
    fi
    # Fallback: kill any leftover dev server of this project.
    pkill -f "$(pwd)/node_modules/astro/bin/astro.mjs dev" 2>/dev/null && echo "Stopped." || true
    ;;
  status)
    load_node
    astro dev status
    ;;
  logs)
    load_node
    astro dev logs --follow
    ;;
  *)
    echo "usage: $0 start|stop|status|logs" >&2
    exit 1
    ;;
esac
