#!/usr/bin/env bash
set -euo pipefail
HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE"
command -v pkg-config >/dev/null || { echo 'pkg-config fehlt.' >&2; exit 2; }
pkg-config --exists libpipewire-0.3 || { echo 'libpipewire-0.3-dev fehlt (pkg-config libpipewire-0.3).' >&2; exit 2; }
command -v node >/dev/null || { echo 'node fehlt.' >&2; exit 2; }
test -s presets.bin || { echo 'Patient presets.bin fehlt.' >&2; exit 2; }
make xnc_daemon_pw
ORIGIN="${XNC_ORIGIN:-null}"
UDP_PORT="${XNC_UDP_PORT:-47811}"
WS_PORT="${XNC_WS_PORT:-47812}"
QUANTUM="${XNC_QUANTUM:-512}"
ARGS=(--pipewire --presets presets.bin --port "$UDP_PORT" --cb "$QUANTUM" --block 128 --lead 2)
if [[ -n "${XNC_FOUNDATION_WAV:-}" ]]; then
  ARGS+=(--foundation-wav "$XNC_FOUNDATION_WAV")
  LABEL="resident WAV: $XNC_FOUNDATION_WAV"
else
  TONE="${XNC_FOUNDATION_TONE:-997}"
  ARGS+=(--foundation-tone "$TONE")
  LABEL="native sentinel ${TONE} Hz"
fi
cleanup() { kill "${BRIDGE_PID:-}" "${DAEMON_PID:-}" 2>/dev/null || true; wait "${BRIDGE_PID:-}" "${DAEMON_PID:-}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
./xnc_daemon_pw "${ARGS[@]}" &
DAEMON_PID=$!
sleep 0.4
node bridge/xnc-ws-bridge.mjs --ws "$WS_PORT" --udp "$UDP_PORT" --origin "$ORIGIN" &
BRIDGE_PID=$!
cat <<MSG
SMART-MERGE FOUNDATION TEST läuft: $LABEL

1. Xensonar mit ?xnc=1 öffnen; Browser-RFL wie im Burst-Fall aktiv lassen.
2. Beat/Material/RFL im Browser wie üblich laufen lassen.
3. Wellenstarter/Keyboard aggressiv triggern, inklusive schneller Glissandi.
4. Entscheidende Beobachtung: Bleibt der native Sentinel/das native WAV ohne Aussetzer?

Dies ist absichtlich ein Falsifikationstest mit Native-Foundation neben dem Browser-Audio,
noch nicht die endgültige Single-Owner-Produktionstopologie. Ctrl-C beendet.
MSG
wait "$DAEMON_PID"
