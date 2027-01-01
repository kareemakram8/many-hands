#!/usr/bin/env bash
# Everything about workshops from outside, with the official A2A SDK in its own environment.
#   node build.mjs KIT && bash tests/outside-all.sh KIT MODULES [folder for screenshots]
set -euo pipefail
KIT=$1; MODULES=$2; SHOTS=${3:-}; SPACE=$(mktemp -d); export NO_PROXY=localhost,127.0.0.1 NODE_NO_WARNINGS=1
trap 'kill $(jobs -p) 2>/dev/null || true' EXIT
echo "== the outside workshop's own tests"; (cd outside/palm-row && PYTHONDONTWRITEBYTECODE=1 python3 -m unittest)
echo "== rules, real HTTP and hostile answers"; node --test --test-reporter=tap tests/outside.test.mjs | grep -E "^(not ok|# (pass|fail|skipped))"
python3 -m venv "$SPACE/a2a"; "$SPACE/a2a/bin/pip" install -q "a2a-sdk[http-server]==1.4.1" uvicorn jsonschema; export A2A_PYTHON="$SPACE/a2a/bin/python"
python3 outside/palm-row/server.py --quiet & FIRST=$!; "$A2A_PYTHON" outside/sdk-example/agent.py 8095 & SECOND=$!; sleep 5
for AT in http://localhost:8090 http://localhost:8095; do
  echo "== the official A2A client asks $AT"; "$A2A_PYTHON" tests/official-client.py $AT
  echo "== the compatibility test on $AT"; node contract/conformance.mjs $AT | grep -E "^FAIL|passed,"
done
kill $FIRST $SECOND; sleep 1
echo "== the page, in Chrome"; node tests/outside-page.mjs "$KIT" "$MODULES" $SHOTS
