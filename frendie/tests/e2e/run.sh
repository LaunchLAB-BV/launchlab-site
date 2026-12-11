#!/usr/bin/env bash
# Real browser journey against the same standalone server used by Docker.
# Requires a disposable *_test PostgreSQL database, Python Playwright and Chromium.
set -euo pipefail
cd "$(dirname "$0")/../.."
source tests/e2e/server-env.sh
node --import tsx scripts/migrate.ts --reset >/dev/null
[ "${SKIP_BUILD:-}" = "1" ] || npm run build >/dev/null
if curl -sf "http://localhost:${PORT}/" >/dev/null 2>&1; then
  echo "De e2e-poort is al in gebruik; stop eerst die server." >&2
  exit 1
fi
# As in Dockerfile: Next does not copy these assets into standalone itself.
cp -R public .next/standalone/
cp -R .next/static .next/standalone/.next/
setsid env HOSTNAME=127.0.0.1 node .next/standalone/server.js > /tmp/frendie-e2e.log 2>&1 &
SERVER=$!
trap 'kill -- -$SERVER 2>/dev/null || true' EXIT
ready=false
for i in $(seq 1 60); do
  if curl -sf "http://localhost:${PORT}/api/health" >/dev/null; then ready=true; break; fi
  sleep 0.5
done
if [ "$ready" != true ]; then
  echo "Standalone-server is niet gezond geworden. Bekijk /tmp/frendie-e2e.log." >&2
  exit 1
fi
export E2E_BASE="${E2E_BASE:-http://localhost:${PORT}}"
python3 tests/e2e/journey.py
