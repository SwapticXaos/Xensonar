#!/usr/bin/env bash
# End-to-end in the REAL PipeWire graph: xnc_daemon --pipewire --no-foundation (sidecar) next to a foundation client
# (stand-in for Chrome's stream), real UDP command storm, sink = probe. Control run without storm first.
#   make PIPEWIRE=1 xnc_daemon xnc_pwtool presets.bin && bash pw/sidecar-e2e.sh        (from native/)
set -u; cd "$(dirname "$0")/.."
export XDG_RUNTIME_DIR=${XDG_RUNTIME_DIR:-/tmp/pwrt-xnc}; mkdir -p "$XDG_RUNTIME_DIR"; chmod 700 "$XDG_RUNTIME_DIR"
CONF=/tmp/xnc-pw-128.conf; sed "s/@QUANTUM@/128/" pw/pipewire-test.conf > $CONF
OUT=pw/results-e2e; rm -rf $OUT; mkdir -p $OUT
ms() { python3 -c 'import time;print(int(time.time()*1000))'; }
run() {  # $1 = label, $2 = storm(1/0)
  pkill -x pipewire 2>/dev/null; sleep 0.4; rm -rf "$XDG_RUNTIME_DIR"/pipewire-0*
  (setsid pipewire -c $CONF > $OUT/daemon.log 2>&1 < /dev/null &)
  for i in $(seq 1 40); do [ -S "$XDG_RUNTIME_DIR/pipewire-0" ] && timeout 2 pw-cli info 0 >/dev/null 2>&1 && break; sleep 0.15; done
  S=$(( $(ms) + 3000 )); E=$(( S + 10500 ))
  ./xnc_daemon --presets presets.bin --port 47811 --pipewire --no-foundation --no-autoconnect --seconds 14.5 > $OUT/$1.daemon.json 2> $OUT/$1.daemon.err &
  DP=$!
  ./xnc_pwtool foundation --name found --start-at $S --end-at $E > $OUT/$1.found.json 2>/dev/null & FP=$!
  ./xnc_pwtool probe --name probe --start-at $S --end-at $E > $OUT/$1.probe.json 2>/dev/null & PP=$!
  for n in found xensonar-owner; do for i in $(seq 1 80); do timeout 2 pw-link -o 2>/dev/null | grep -q "^$n:output_FR" && break; sleep 0.1; done
    pw-link $n:output_FL probe:input_FL 2>/dev/null; pw-link $n:output_FR probe:input_FR 2>/dev/null; done
  SP=""; if [ "$2" = 1 ]; then node pw/udp-storm.mjs 47811 3500 > $OUT/$1.storm.json & SP=$!; fi
  wait $DP $FP $PP $SP 2>/dev/null; sleep 0.3; pkill -x pipewire 2>/dev/null
}
run control 0; run storm 1
python3 - <<'PY'
import json
def L(p):
    try: return json.loads(open(p).read().strip().splitlines()[-1])
    except Exception as e: return {'error': str(e)}
out = {k: {'probe': L(f'pw/results-e2e/{k}.probe.json'), 'found': L(f'pw/results-e2e/{k}.found.json'), 'daemon': L(f'pw/results-e2e/{k}.daemon.json'), 'storm': L(f'pw/results-e2e/{k}.storm.json') if k == 'storm' else None} for k in ('control', 'storm')}
json.dump(out, open('pw-e2e-report.json', 'w'), indent=1)
for k, v in out.items():
    p, d = v['probe'], v['daemon']
    print(f"{k:8s} sink cycles measured={p.get('measured')} skipped={p.get('skipped_cycles')} late={p.get('late_intervals')} imax={p.get('interval_ms_max')}ms | daemon accepted={d.get('accepted')} partials={d.get('tones_admitted')} stale={d.get('rej_stale')} shed={d.get('shed')} age_max={d.get('age_ms_max')}ms plyMiss={d.get('player_frames_missed')} | storm={v['storm']}")
PY
