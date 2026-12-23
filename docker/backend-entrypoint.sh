#!/bin/sh
set -e

# Wait for PostgreSQL, then bring the schema up to date before starting the server.
if [ -n "$POSTGRES_DB" ]; then
  echo "Waiting for database ${POSTGRES_HOST:-db}:${POSTGRES_PORT:-5432}..."
  python - <<'PY'
import os, socket, sys, time
host, port = os.getenv('POSTGRES_HOST', 'db'), int(os.getenv('POSTGRES_PORT', '5432'))
for _ in range(60):
    try:
        socket.create_connection((host, port), timeout=2).close()
        sys.exit(0)
    except OSError:
        time.sleep(1)
sys.exit('Database is not reachable.')
PY
fi

python manage.py migrate --noinput

exec "$@"
