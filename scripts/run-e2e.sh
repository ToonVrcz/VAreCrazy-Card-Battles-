#!/usr/bin/env bash
# Runs the browser checks (scripts/*-e2e.cjs) one at a time against the local in-memory server and prints a summary.
# Usage: scripts/run-e2e.sh [name ...]   e.g. scripts/run-e2e.sh tutorial story   (no name = all, about 25 minutes)
# Logs: $E2E_LOGS (default /tmp/vcz-e2e). Each check gets its own port and its own process group, so no server is left running.
cd "$(dirname "$0")/.." || exit 2
LOGS=${E2E_LOGS:-/tmp/vcz-e2e}; mkdir -p "$LOGS"; port=${E2E_PORT:-9400}; bad=0
if [ $# -gt 0 ]; then files=(); for n in "$@"; do files+=("scripts/$n-e2e.cjs"); done; else files=(scripts/*-e2e.cjs); fi
for f in "${files[@]}"; do
  n=$(basename "$f" -e2e.cjs); port=$((port+1)); log="$LOGS/$n.log"; srv=; t=$(date +%s)
  export PORT=$port
  if ! grep -q 'spawn(' "$f"; then   # checks that expect a server that is already running
    E2E_SIGNATURE=1 E2E_SIGNATURE_PUBLISHED=1 setsid npx tsx scripts/playtest-server.ts >"$LOGS/$n.server.log" 2>&1 & srv=$!
    for _ in $(seq 90); do grep -q READY "$LOGS/$n.server.log" && break; sleep 1; done
  fi
  setsid timeout "${E2E_TIMEOUT:-900}" node "$f" >"$log" 2>&1 & pid=$!; wait $pid; code=$?
  kill -- -$pid 2>/dev/null; [ -n "$srv" ] && kill -- -$srv 2>/dev/null
  [ $code = 0 ] || bad=$((bad+1))
  echo "$([ $code = 0 ] && echo PASS || echo FAIL) $n ($(($(date +%s)-t))s)"
done
echo "failed: $bad of ${#files[@]}"; [ $bad = 0 ]
