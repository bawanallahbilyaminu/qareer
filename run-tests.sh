#!/bin/bash
# Runs every screen and form test at once. Needs Chrome and: npm i puppeteer-core react@18 react-dom@18 react-select@5 esbuild
cd "$(dirname "$0")"; mkdir -p /tmp/shots ${SHOTS:-/tmp/shots}; pids=()
for t in ${@:-path forms real cvread mail trouble smart more widgets grab help inside better again claude newest setup sections morejobs count both next alerts fits names typed word duties}; do [ -f test/$t.js ] || continue; (timeout 110 node test/$t.js ${SHOTS:-/tmp/shots} > ${LOG:-/tmp/test}-$t.log 2>&1; echo "== $t: exit $?" >> ${LOG:-/tmp/test}-$t.log) & pids+=($!); done
wait "${pids[@]}"; for t in ${@:-path forms real cvread mail trouble smart more widgets grab help inside better again claude newest setup sections morejobs count both next alerts fits names typed word duties}; do grep -vE '^ok ' ${LOG:-/tmp/test}-$t.log 2>/dev/null | grep -v agent-proxy; echo "$t: $(grep -c '^ok' ${LOG:-/tmp/test}-$t.log) passed, $(grep -c '^FAIL' ${LOG:-/tmp/test}-$t.log) failed"; done
