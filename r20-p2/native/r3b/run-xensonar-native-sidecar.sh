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
cleanup() { kill "${BRIDGE_PID:-}" "${DAEMON_PID:-}" 2>/dev/null || true; wait "${BRIDGE_PID:-}" "${DAEMON_PID:-}" 2>/dev/null || true; }
trap cleanup EXIT INT TERM
./xnc_daemon_pw --pipewire --no-foundation --presets presets.bin --port "$UDP_PORT" --cb "$QUANTUM" --block 128 --lead 2 &
DAEMON_PID=$!
sleep 0.4
node bridge/xnc-ws-bridge.mjs --ws "$WS_PORT" --udp "$UDP_PORT" --origin "$ORIGIN" &
BRIDGE_PID=$!
echo "Xensonar Native Player sidecar läuft. Browser: ?xnc=1 | Origin: $ORIGIN | Ctrl-C beendet."
wait "$DAEMON_PID"
