#!/bin/sh
# Runs a private MySQL for local testing, on port 3307, with its data in .mysql-local/.
# It does not touch any MySQL already installed. Stop it with Ctrl+C.
set -e
cd "$(dirname "$0")/.."
DIR="$PWD/.mysql-local"
SOCKET="/tmp/invoice-studio-mysql.sock"

if [ ! -d "$DIR/data/mysql" ]; then
  mkdir -p "$DIR"
  mysqld --no-defaults --initialize-insecure --datadir="$DIR/data"
  cat > "$DIR/init.sql" <<'SQL'
CREATE DATABASE IF NOT EXISTS invoice_studio CHARACTER SET utf8mb4;
CREATE USER IF NOT EXISTS 'invoice'@'127.0.0.1' IDENTIFIED BY 'local-dev-only';
GRANT ALL ON invoice_studio.* TO 'invoice'@'127.0.0.1';
SQL
fi

exec mysqld --no-defaults --datadir="$DIR/data" --port=3307 --bind-address=127.0.0.1 \
  --socket="$SOCKET" --mysqlx=OFF --init-file="$DIR/init.sql"
