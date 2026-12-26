#!/bin/bash
# Source from setup/start only. Paths are relative to this project.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
RUNTIME="$ROOT/runtime"
DOWNLOADS="$RUNTIME/downloads"
LOGS="$ROOT/data/logs"
MYSQL_BASE="$RUNTIME/mysql"
MYSQL_DATA="$RUNTIME/mysql-data"
MYSQL_SOCKET="$RUNTIME/mysql.sock"
MYSQL_PORT=3307
MYSQL_PID="$RUNTIME/mysql.pid"
DB_ENV="$RUNTIME/database.env"
ADMIN_CNF="$RUNTIME/mysql-admin.cnf"
export UV_NO_CONFIG=1
export UV_UNMANAGED_INSTALL="$RUNTIME/uv"
export UV_PYTHON_INSTALL_DIR="$RUNTIME/python"
export UV_PYTHON_BIN_DIR="$RUNTIME/python-bin"
export UV_CACHE_DIR="$RUNTIME/uv-cache"
export UV_TOOL_DIR="$RUNTIME/uv-tools"
export UV_TOOL_BIN_DIR="$RUNTIME/uv-tool-bin"
export XDG_CACHE_HOME="$RUNTIME/cache"
export XDG_DATA_HOME="$RUNTIME/xdg-data"
export XDG_CONFIG_HOME="$RUNTIME/xdg-config"
export npm_config_cache="$RUNTIME/npm-cache"
export npm_config_userconfig="$RUNTIME/npmrc"
export PATH="$RUNTIME/node/bin:$RUNTIME/uv:$PATH"
mkdir -p "$RUNTIME" "$DOWNLOADS" "$LOGS"
download() {
 local url="$1" target="$2"
 if [[ -s "$target" ]]; then return; fi
 echo "Downloading $(basename "$target")"
 curl --fail --location --retry 2 --connect-timeout 20 --max-time 1200 --output "$target.part" "$url"
 mv "$target.part" "$target"
}
check_platform() {
 if [[ "$(uname -s)" != Darwin || "$(uname -m)" != arm64 ]]; then
  echo "This installer is for Apple Silicon macOS. Run it on your M4 Mac (native Terminal)." >&2; exit 1
 fi
}
