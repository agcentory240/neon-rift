#!/usr/bin/env bash
# Запуск NEON RIFT: локальный сервер + браузер.
# ES-модули не работают через file://, поэтому нужен http.
set -e
cd "$(dirname "$0")"
PORT="${1:-8123}"
echo "NEON RIFT → http://127.0.0.1:${PORT}"
python3 -m http.server "$PORT" --bind 127.0.0.1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null' EXIT
sleep 0.7
if command -v open >/dev/null 2>&1; then open "http://127.0.0.1:${PORT}"; fi
wait $SERVER_PID
