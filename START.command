#!/bin/bash
set -Eeuo pipefail
source "$(cd "$(dirname "$0")" && pwd)/scripts/local-env.sh"
source "$ROOT/scripts/mysql-local.sh"
check_platform
if [[ ! -f "$RUNTIME/setup-complete" || ! -f "$DB_ENV" || ! -f "$ROOT/frontend/dist/index.html" ]]; then
 echo "Run SETUP.command first." >&2; exit 1
fi
source "$DB_ENV"
backend_pid=""
cleanup() {
 if [[ -n "$backend_pid" ]]; then kill -TERM "$backend_pid" 2>/dev/null || true; wait "$backend_pid" 2>/dev/null || true; fi
 stop_mysql
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
# Do not interfere with other local services.
if /usr/sbin/lsof -nP -iTCP:8000 -sTCP:LISTEN 2>/dev/null | grep -q LISTEN; then
 echo "Port 8000 is occupied. Close the other application, then retry." >&2; exit 1
fi
start_mysql normal
"$ROOT/backend/.venv/bin/python" "$ROOT/scripts/verify_mysql.py"
cd "$ROOT/backend"
"$ROOT/backend/.venv/bin/python" -m uvicorn cockpit.main:app --host 127.0.0.1 --port 8000 > "$LOGS/backend.log" 2>&1 &
backend_pid=$!
for ((i=0;i<30;i++)); do
 if ! kill -0 "$backend_pid" 2>/dev/null; then echo "Backend failed. See data/logs/backend.log"; exit 1; fi
 if curl -fsS http://127.0.0.1:8000/api/health >/dev/null 2>&1; then
  open http://127.0.0.1:8000/
  echo "Cockpit: http://127.0.0.1:8000/"
  echo "API: http://127.0.0.1:8000/docs"
  echo "Keep this Terminal open. Press Control+C to stop the project and database."
  wait "$backend_pid"
  exit 0
 fi
 sleep 1
done
echo "The backend did not start in time. See data/logs/backend.log." >&2; exit 1
