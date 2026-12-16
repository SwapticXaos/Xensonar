#!/bin/bash
# Runs the regression tests that are known green (tests/GREEN_NODE_TESTS.txt) against the current tree.
# Tests come from the Oct-28 source tree; some read dist/XenSonar_Standalone.html. Since MIN-01 index.html is compacted, so these
# source-reading tests get the uncompacted delivery (build.py --plain: same code before compaction).
set -u
cd "$(dirname "$0")/.."
if ! { mkdir -p dist && python3 tools/build.py --plain >/dev/null && cp dist/XenSonar_PLAIN.html dist/XenSonar_Standalone.html; }; then
  echo "Preparing the standalone test build failed." >&2
  exit 1
fi
logs=dist/unit-logs
rm -rf -- "$logs" && mkdir -p "$logs" || exit 1
printf 'test\tstatus\texit_code\n' > "$logs/results.tsv" || exit 1
pass=0; fail=0; failed=()
while read -r t; do
  [ -z "$t" ] && continue
  if [[ "$t" == *.test.cjs ]]; then cmd=(node --test "tests/$t"); else cmd=(node "tests/$t"); fi
  test_log="$logs/$t.log"
  mkdir -p "$(dirname "$test_log")" || exit 1
  if timeout 180 "${cmd[@]}" >"$test_log" 2>&1 </dev/null; then
    printf '%s\tPASS\t0\n' "$t" >> "$logs/results.tsv" || exit 1
    pass=$((pass+1))
  else
    rc=$?
    printf '%s\tFAIL\t%s\n' "$t" "$rc" >> "$logs/results.tsv" || exit 1
    fail=$((fail+1)); failed+=("$t")
    echo "FAIL $t"
    tail -12 "$test_log"
    if [[ -n "${GITHUB_ACTIONS:-}" ]]; then
      msg=$(tail -6 "$test_log" | tr '\n' ' ' | sed 's/%/%25/g; s/\r/%0D/g')
      echo "::error file=tests/$t,title=Unit test failed: $t::$msg"
    fi
  fi
done < tests/GREEN_NODE_TESTS.txt
echo "PASS $pass  FAIL $fail"
for t in "${failed[@]:-}"; do [ -n "$t" ] && echo "  failed: $t"; done
[ "$fail" -eq 0 ]
