#!/bin/bash
# Local MySQL process only. No global daemon, no sudo.
mysql_child=""
stop_mysql() {
 if [[ -n "$mysql_child" ]]; then
  kill -TERM "$mysql_child" 2>/dev/null || true
  wait "$mysql_child" 2>/dev/null || true
  mysql_child=""
 fi
}
start_mysql() {
 local mode="${1:-normal}"
 if [[ -S "$MYSQL_SOCKET" ]]; then
  if "$MYSQL_BASE/bin/mysqladmin" --no-defaults --host=localhost --protocol=SOCKET --socket="$MYSQL_SOCKET" ping >/dev/null 2>&1; then
   echo "Project database is already running. Close its existing Terminal first." >&2; return 1
  fi
  # Remove only a stale socket in this project's runtime.
  rm -f "$MYSQL_SOCKET"
 fi
 local extra=(--bind-address=127.0.0.1)
 [[ "$mode" == bootstrap ]] && extra+=(--skip-networking)
 "$MYSQL_BASE/bin/mysqld" --no-defaults --basedir="$MYSQL_BASE" --datadir="$MYSQL_DATA" --socket="$MYSQL_SOCKET" --pid-file="$MYSQL_PID" --port="$MYSQL_PORT" --mysqlx=OFF --log-error="$LOGS/mysql.log" --local-infile=OFF "${extra[@]}" &
 mysql_child=$!
 for ((i=0;i<90;i++)); do
  if ! kill -0 "$mysql_child" 2>/dev/null; then
   echo "MySQL stopped during startup. See data/logs/mysql.log." >&2; return 1
  fi
  if "$MYSQL_BASE/bin/mysqladmin" --no-defaults --host=localhost --protocol=SOCKET --socket="$MYSQL_SOCKET" ping >/dev/null 2>&1; then
   return 0
  fi
  sleep 1
 done
 echo "Database did not become ready. See data/logs/mysql.log." >&2; return 1
}
setup_mysql() {
 local package="mysql-8.4.13.1-macos15-arm64.tar.gz"
 local checksum="caf8e9207d6a99585448690cd3802599"
 if [[ ! -x "$MYSQL_BASE/bin/mysqld" ]]; then
  download "https://cdn.mysql.com/Downloads/MySQL-8.4/$package" "$DOWNLOADS/$package"
  if [[ "$(md5 -q "$DOWNLOADS/$package")" != "$checksum" ]]; then
   echo "MySQL checksum mismatch. Delete the archive in runtime/downloads and retry." >&2; return 1
  fi
  mkdir -p "$MYSQL_BASE"
  tar -xzf "$DOWNLOADS/$package" --strip-components=1 -C "$MYSQL_BASE"
 fi
 # Reuse previously created credentials; never regenerate them for an existing database.
 if [[ ! -f "$DB_ENV" || ! -f "$ADMIN_CNF" ]]; then
  if [[ -d "$MYSQL_DATA/mysql" ]]; then
   echo "Existing project database found but its credentials are missing. Do not reset it." >&2; return 1
  fi
  local apppass rootpass
  apppass="$(openssl rand -hex 24)"
  rootpass="$(openssl rand -hex 24)"
  (umask 077
   printf 'export COCKPIT_STORAGE=mysql\nexport MYSQL_HOST=127.0.0.1\nexport MYSQL_PORT=3307\nexport MYSQL_USER=cockpit\nexport MYSQL_PASSWORD=%s\nexport MYSQL_DATABASE=smart_cockpit\n' "$apppass" > "$DB_ENV"
   printf '[client]\nuser=root\npassword=%s\n' "$rootpass" > "$ADMIN_CNF"
  )
 fi
 chmod 600 "$DB_ENV" "$ADMIN_CNF"
 source "$DB_ENV"
 if [[ ! -d "$MYSQL_DATA/mysql" ]]; then
  mkdir -p "$MYSQL_DATA"
  "$MYSQL_BASE/bin/mysqld" --no-defaults --initialize-insecure --basedir="$MYSQL_BASE" --datadir="$MYSQL_DATA" --log-error="$LOGS/mysql-init.log"
 fi
 start_mysql bootstrap
 local rootpass
 rootpass="$(sed -n 's/^password=//p' "$ADMIN_CNF")"
 [[ "$rootpass" =~ ^[0-9a-f]{48}$ && "$MYSQL_PASSWORD" =~ ^[0-9a-f]{48}$ ]] || { echo "Invalid project credentials" >&2; return 1; }
 local auth=()
 if "$MYSQL_BASE/bin/mysql" --defaults-file="$ADMIN_CNF" --host=localhost --protocol=SOCKET --socket="$MYSQL_SOCKET" -e 'SELECT 1' >/dev/null 2>&1; then
  auth=(--defaults-file="$ADMIN_CNF")
 else
  auth=(--no-defaults --user=root --skip-password)
 fi
 {
  cat "$ROOT/database/schema.sql"
  printf "\nCREATE USER IF NOT EXISTS 'cockpit'@'localhost' IDENTIFIED BY '%s';\n" "$MYSQL_PASSWORD"
  printf "ALTER USER 'cockpit'@'localhost' IDENTIFIED BY '%s';\n" "$MYSQL_PASSWORD"
  printf "CREATE USER IF NOT EXISTS 'cockpit'@'127.0.0.1' IDENTIFIED BY '%s';\n" "$MYSQL_PASSWORD"
  printf "ALTER USER 'cockpit'@'127.0.0.1' IDENTIFIED BY '%s';\n" "$MYSQL_PASSWORD"
  printf "GRANT SELECT, INSERT, UPDATE ON smart_cockpit.* TO 'cockpit'@'localhost';\n"
  printf "GRANT SELECT, INSERT, UPDATE ON smart_cockpit.* TO 'cockpit'@'127.0.0.1';\n"
  printf "ALTER USER 'root'@'localhost' IDENTIFIED BY '%s';\n" "$rootpass"
 } | "$MYSQL_BASE/bin/mysql" "${auth[@]}" --host=localhost --protocol=SOCKET --socket="$MYSQL_SOCKET"
 stop_mysql
 start_mysql normal
 "$ROOT/backend/.venv/bin/python" "$ROOT/scripts/verify_mysql.py"
 stop_mysql
}
