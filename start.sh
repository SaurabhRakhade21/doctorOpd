#!/usr/bin/env bash
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is missing. Add your demo PostgreSQL connection string to the server environment."
  exit 1
fi

echo "Preparing the separate demo database with sample data..."
python /app/backend/init_db.py

echo "Starting the Python API..."
python -m uvicorn app:app --app-dir /app/backend --host 127.0.0.1 --port 5000 &
PYTHON_PID=$!

echo "Starting the Node.js website..."
node /app/server.js &
NODE_PID=$!

stop_services() {
  kill "$NODE_PID" "$PYTHON_PID" 2>/dev/null || true
  wait "$NODE_PID" 2>/dev/null || true
  wait "$PYTHON_PID" 2>/dev/null || true
}

trap stop_services EXIT
trap 'exit 0' SIGTERM SIGINT

set +e
wait -n "$NODE_PID" "$PYTHON_PID"
STATUS=$?
set -e
exit "$STATUS"
