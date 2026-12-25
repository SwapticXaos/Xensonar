#!/usr/bin/env bash
# Real-PipeWire experiments for the temporal-isolation hypothesis. One fresh daemon per scenario.
#   QUANTUM=128 DURATION=6 bash pw/run-pw-experiments.sh          (from native/, after: make xnc_pwtool presets.bin)
# Graph: [clients] -> probe (capture stream = the sink; mixes all clients, sample-exact glitch detector), clock = Dummy-Driver
set -u
cd "$(dirname "$0")/.."
Q=${QUANTUM:-128}; DUR=${DURATION:-6}; SETUP=${SETUP:-3}; BURN=${BURN_US:-8000}
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/tmp/pwrt-xnc}
OUT=pw/results; rm -rf $OUT; mkdir -p $OUT "$XDG_RUNTIME_DIR"; chmod 700 "$XDG_RUNTIME_DIR"
CONF=/tmp/xnc-pw-$Q.conf; sed "s/@QUANTUM@/$Q/" pw/pipewire-test.conf > $CONF
[ -f presets.bin ] || { echo 'presets.bin missing (make presets.bin)' >&2; exit 2; }
[ -x ./xnc_pwtool ] || { echo 'xnc_pwtool missing (make xnc_pwtool)' >&2; exit 2; }
ms() { python3 -c 'import time;print(int(time.time()*1000))'; }
quiet() { grep -v acquire_rt; }

start_daemon() {
  pkill -x pipewire 2>/dev/null; sleep 0.4; rm -rf "$XDG_RUNTIME_DIR"/pipewire-0*
  (setsid pipewire -c $CONF > $OUT/daemon.log 2>&1 < /dev/null &)
  for i in $(seq 1 40); do [ -S "$XDG_RUNTIME_DIR/pipewire-0" ] && timeout 2 pw-cli info 0 >/dev/null 2>&1 && return 0; sleep 0.15; done
  echo "daemon did not come up" >&2; return 1
}

link_when_ready() {  # $1 = playback node names (space separated), $2 = probe node
  for i in $(seq 1 80); do timeout 2 pw-link -i 2>/dev/null | grep -q "^$2:input_FR" && break; sleep 0.1; done
  for n in $1; do
    for i in $(seq 1 80); do timeout 2 pw-link -o 2>/dev/null | grep -q "^$n:output_FR" && break; sleep 0.1; done
    pw-link "$n:output_FL" "$2:input_FL" 2>/dev/null; pw-link "$n:output_FR" "$2:input_FR" 2>/dev/null
  done
}

SCN=""; PIDS=""; NAMES=""
begin() { SCN=$1; PIDS=""; NAMES=""; S=$(( $(ms) + SETUP*1000 )); E=$(( S + DUR*1000 )); start_daemon || return 1; echo "== $SCN"; }
launch() {  # role name [args...]
  local role=$1 name=$2; shift 2
  ./xnc_pwtool $role --name $name --quantum $Q --start-at $S --end-at $E --presets presets.bin "$@" > $OUT/$SCN.$name.json 2> $OUT/$SCN.$name.err &
  PIDS="$PIDS $!"; [ $role != probe ] && NAMES="$NAMES $name"
}
finish() {
  link_when_ready "$NAMES" probe
  wait $PIDS 2>/dev/null; pkill -f "xnc_cpuhog" 2>/dev/null
  for f in $OUT/$SCN.*.json; do [ -s "$f" ] || echo "!! CLIENT FAILED (no result): $f: $(grep -v acquire_rt ${f%.json}.err | head -1)"; done
  pkill -x pipewire 2>/dev/null; sleep 0.3
}
cpuhogs() { for i in 1 2; do (exec -a xnc_cpuhog bash -c 'while :; do :; done') & done; }

REPS=${REPS:-3}
run_all() {
  local R=$1
  begin "S0_owner_baseline__r$R"  && { launch owner owner --tone 440;                                   launch probe probe; finish; }
  begin "S0_foundation_alone__r$R" && { launch foundation found;                                         launch probe probe; finish; }
  begin "S1_separate_late_client__r$R" && { launch foundation found; launch hog hog --burn-us $BURN;      launch probe probe; finish; }
  begin "S2_owner_coupled__r$R"   && { launch owner owner --tone 440 --inline --burn-us $BURN;           launch probe probe; finish; }
  begin "S3_owner_isolated__r$R"  && { launch owner owner --tone 440 --burn-us $BURN;                    launch probe probe; finish; }
  begin "S4_sidecar__r$R"         && { launch foundation found; launch owner side --no-foundation --burn-us $BURN; launch probe probe; finish; }
  begin "S5_isolated_cpu_contention__r$R" && { cpuhogs; launch owner owner --tone 440 --burn-us $BURN;   launch probe probe; finish; }
  begin "S6_coupled_cpu_contention__r$R"  && { cpuhogs; launch owner owner --tone 440 --inline --burn-us $BURN; launch probe probe; finish; }
}
for r in $(seq 1 $REPS); do run_all $r; done
echo "done"
