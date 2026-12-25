#!/usr/bin/env bash
set -euo pipefail

HERE="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd -- "$HERE/../.." && pwd)"

UDP_PORT="${XNC_UDP_PORT:-47811}"
WS_PORT="${XNC_WS_PORT:-47812}"
HTTP_PORT="${XNC_HTTP_PORT:-8765}"
QUANTUM="${XNC_QUANTUM:-512}"
BLOCK="${XNC_BLOCK:-128}"
LEAD="${XNC_LEAD:-2}"
RFL_GAIN="${XNC_RFL_GAIN:-1.0}"
FOUNDATION_GAIN="${XNC_FOUNDATION_GAIN:-1.0}"
FOUNDATION_TONE="${XNC_FOUNDATION_TONE:-997}"
RFL_WAV="${XNC_RFL_WAV:-}"
FOUNDATION_WAV="${XNC_FOUNDATION_WAV:-}"
HTML="${XNC_HTML:-}"
NO_OPEN=0
CHECK_ONLY=0

usage() {
  cat <<'TXT'
Xensonar 400.9 — Full Owner / Resident RFL physical test

Usage:
  ./run-xensonar-400_9-full-owner-test.sh --rfl MATERIAL.wav [--foundation BED.wav]
  ./run-xensonar-400_9-full-owner-test.sh --rfl MATERIAL.wav --sentinel 997
  ./run-xensonar-400_9-full-owner-test.sh --check

Options:
  --rfl FILE          REQUIRED for Full Owner. Must be the same 48 kHz mono/stereo material
                      that is selected as the RFL material inside Xensonar.
  --foundation FILE   Resident protected Beat+Material loop. Best musical protection test.
  --sentinel HZ       Instead of a Foundation WAV, use a continuous native test tone.
  --html FILE         Verified single-file Xensonar HTML to serve.
  --no-open           Do not launch the browser automatically.
  --check             Only check local build/runtime prerequisites.
  -h, --help          Show this help.

With no arguments, a simple file picker is used when zenity is available.

Environment overrides:
  XNC_QUANTUM=512  XNC_BLOCK=128  XNC_LEAD=2
  XNC_RFL_GAIN=1.0 XNC_FOUNDATION_GAIN=1.0
  XNC_UDP_PORT=47811 XNC_WS_PORT=47812 XNC_HTTP_PORT=8765
TXT
}

while (($#)); do
  case "$1" in
    --rfl) shift; RFL_WAV="${1:-}" ;;
    --foundation) shift; FOUNDATION_WAV="${1:-}" ;;
    --sentinel) shift; FOUNDATION_TONE="${1:-997}"; FOUNDATION_WAV="" ;;
    --html) shift; HTML="${1:-}" ;;
    --no-open) NO_OPEN=1 ;;
    --check) CHECK_ONLY=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unbekannte Option: $1" >&2; usage >&2; exit 2 ;;
  esac
  shift || true
done

need() { command -v "$1" >/dev/null 2>&1 || { echo "FEHLT: $1" >&2; return 1; }; }

FAIL=0
for cmd in gcc make pkg-config node python3; do need "$cmd" || FAIL=1; done
if command -v pkg-config >/dev/null 2>&1; then
  if ! pkg-config --exists libpipewire-0.3; then
    echo "FEHLT: PipeWire Development-Paket (pkg-config libpipewire-0.3)." >&2
    echo "Auf Ubuntu typischerweise: sudo apt install libpipewire-0.3-dev" >&2
    FAIL=1
  fi
fi
[[ -s "$HERE/presets.bin" ]] || { echo "FEHLT: $HERE/presets.bin (echte Xensonar-Presetbank)" >&2; FAIL=1; }

if (( CHECK_ONLY )); then
  if (( FAIL )); then exit 2; fi
  echo "400.9 Full-Owner Voraussetzungen: PASS"
  exit 0
fi
(( FAIL == 0 )) || exit 2

# Friendly no-argument path for the normal desktop workflow.
if [[ -z "$RFL_WAV" && -t 0 && -x "$(command -v zenity 2>/dev/null || true)" ]]; then
  RFL_WAV="$(zenity --file-selection --title='400.9: RFL-Material wählen (48 kHz WAV, identisch zum Material in Xensonar)' 2>/dev/null || true)"
  [[ -n "$RFL_WAV" ]] || { echo "Abgebrochen: RFL-Material ist für den Full-Owner-Test erforderlich." >&2; exit 2; }
  if zenity --question --title='400.9 Foundation' --text='Hast du ein vorbereitetes Beat+Material-Foundation-WAV?\n\nJa = musikalischer Schutztest\nNein = objektiver 997-Hz-Sentinel' 2>/dev/null; then
    FOUNDATION_WAV="$(zenity --file-selection --title='Foundation Beat+Material WAV wählen (48 kHz)' 2>/dev/null || true)"
  fi
fi

[[ -n "$RFL_WAV" ]] || { echo "--rfl MATERIAL.wav fehlt. Full Owner wird absichtlich nicht ohne residenten RFL gestartet." >&2; usage >&2; exit 2; }
[[ -f "$RFL_WAV" ]] || { echo "RFL-WAV nicht gefunden: $RFL_WAV" >&2; exit 2; }
if [[ -n "$FOUNDATION_WAV" ]]; then
  [[ -f "$FOUNDATION_WAV" ]] || { echo "Foundation-WAV nicht gefunden: $FOUNDATION_WAV" >&2; exit 2; }
fi

if [[ -z "$HTML" ]]; then
  if [[ -s "$ROOT/dist/index.html" ]]; then HTML="$ROOT/dist/index.html"
  elif [[ -s "$ROOT/index.html" && $(stat -c '%s' "$ROOT/index.html") -gt 1000000 ]]; then HTML="$ROOT/index.html"
  else
    echo "Keine verifizierte Single-File-HTML gefunden. Nutze --html FILE oder XNC_HTML=..." >&2
    exit 2
  fi
fi
[[ -s "$HTML" ]] || { echo "HTML nicht gefunden/leer: $HTML" >&2; exit 2; }

RFL_WAV="$(realpath "$RFL_WAV")"
HTML="$(realpath "$HTML")"
if [[ -n "$FOUNDATION_WAV" ]]; then FOUNDATION_WAV="$(realpath "$FOUNDATION_WAV")"; fi

cleanup() {
  set +e
  for pid in "${HTTP_PID:-}" "${BRIDGE_PID:-}" "${DAEMON_PID:-}"; do
    [[ -n "$pid" ]] && kill "$pid" 2>/dev/null || true
  done
  for pid in "${HTTP_PID:-}" "${BRIDGE_PID:-}" "${DAEMON_PID:-}"; do
    [[ -n "$pid" ]] && wait "$pid" 2>/dev/null || true
  done
}
trap cleanup EXIT INT TERM

cd "$HERE"
echo "[1/4] Baue Native PipeWire Owner ..."
make -s xnc_daemon_pw

DAEMON_ARGS=(--pipewire --presets presets.bin --port "$UDP_PORT" --cb "$QUANTUM" --block "$BLOCK" --lead "$LEAD" --rfl-wav "$RFL_WAV" --rfl-gain "$RFL_GAIN")
if [[ -n "$FOUNDATION_WAV" ]]; then
  DAEMON_ARGS+=(--foundation-wav "$FOUNDATION_WAV" --foundation-gain "$FOUNDATION_GAIN")
  FOUNDATION_LABEL="resident Beat+Material: $FOUNDATION_WAV"
else
  DAEMON_ARGS+=(--foundation-tone "$FOUNDATION_TONE" --foundation-gain "$FOUNDATION_GAIN")
  FOUNDATION_LABEL="native Sentinel: ${FOUNDATION_TONE} Hz"
fi

echo "[2/4] Starte einen physischen PipeWire-Owner ..."
./xnc_daemon_pw "${DAEMON_ARGS[@]}" >"${TMPDIR:-/tmp}/xensonar-4009-daemon.log" 2>&1 &
DAEMON_PID=$!
sleep 0.45
if ! kill -0 "$DAEMON_PID" 2>/dev/null; then
  echo "Native Owner ist beim Start beendet worden:" >&2
  cat "${TMPDIR:-/tmp}/xensonar-4009-daemon.log" >&2 || true
  exit 3
fi

ORIGIN="http://127.0.0.1:${HTTP_PORT}"
echo "[3/4] Starte bounded WebSocket→UDP Control Bridge ..."
node bridge/xnc-ws-bridge.mjs --ws "$WS_PORT" --udp "$UDP_PORT" --origin "$ORIGIN" >"${TMPDIR:-/tmp}/xensonar-4009-bridge.log" 2>&1 &
BRIDGE_PID=$!
sleep 0.20
if ! kill -0 "$BRIDGE_PID" 2>/dev/null; then
  echo "Bridge ist beim Start beendet worden:" >&2
  cat "${TMPDIR:-/tmp}/xensonar-4009-bridge.log" >&2 || true
  exit 3
fi

HTML_DIR="$(dirname "$HTML")"
HTML_NAME="$(basename "$HTML")"
echo "[4/4] Starte lokalen HTML-Server ..."
(
  cd "$HTML_DIR"
  exec python3 -m http.server "$HTTP_PORT" --bind 127.0.0.1
) >"${TMPDIR:-/tmp}/xensonar-4009-http.log" 2>&1 &
HTTP_PID=$!
sleep 0.20
if ! kill -0 "$HTTP_PID" 2>/dev/null; then
  echo "HTML-Server ist beim Start beendet worden:" >&2
  cat "${TMPDIR:-/tmp}/xensonar-4009-http.log" >&2 || true
  exit 3
fi

# Artifact names are deliberately whitespace-free; still encode the only common special character here.
ENC_NAME="${HTML_NAME// /%20}"
URL="http://127.0.0.1:${HTTP_PORT}/${ENC_NAME}?bluefield=1&xnc=1&xncRfl=1&xncFullOwner=1"

cat <<MSG

============================================================
XENSONAR 400.9 · FULL OWNER / RESIDENT RFL TEST
============================================================
Foundation : $FOUNDATION_LABEL
RFL asset  : $RFL_WAV
Quantum    : $QUANTUM frames
Lane block : $BLOCK frames · lead $LEAD
URL        : $URL

WICHTIG:
- Das RFL-WAV muss inhaltlich und in der Frame-Geometrie dem Material entsprechen,
  das du anschließend in Xensonar für Root Follow auswählst.
- Der Browser schaltet seinen Hardware-Master erst ab, wenn der echte Daemon per
  Diagnose sowohl Foundation als auch residenten RFL bestätigt.
- In der UI muss "NATIVE FULL OWNER · AKTIV" erscheinen. Sonst ist der Test NICHT aktiv.
- Bei einem Materialwechsel, der nicht mehr zum residenten RFL-Asset passt, fällt Xensonar
  bewusst auf den 400.8-Browser-RFL zurück statt einen falschen Performancegewinn vorzutäuschen.

PHYSISCHER STRESSTEST:
1. Root Follow aktivieren und das zum RFL-WAV passende Material wählen.
2. Beat/Material laufen lassen.
3. Hadouken/Wellenstarter, Akkorde, schnelle Wiederholungen und 15–30-Tasten-Glissandi spielen.
4. Prüfen: Bleibt die Foundation lückenlos? Bleibt RFL musikalisch fließend? Sind frische
   Player-Attacks direkt und entstehen KEINE verspäteten Catch-up-Wolken?

Interpretation:
- Foundation stabil, RFL/Player degradiert lokal -> Failure-Domain-Prinzip funktioniert.
- Foundation selbst burstet -> unterhalb/innerhalb des tatsächlichen Owner/PipeWire/Sink-Pfads suchen.

Logs:
  ${TMPDIR:-/tmp}/xensonar-4009-daemon.log
  ${TMPDIR:-/tmp}/xensonar-4009-bridge.log
  ${TMPDIR:-/tmp}/xensonar-4009-http.log

Ctrl-C beendet Daemon, Bridge und Server.
============================================================
MSG

if (( NO_OPEN == 0 )) && command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 || true
fi

# Keep the foreground launcher alive and surface daemon death immediately.
while kill -0 "$DAEMON_PID" 2>/dev/null; do sleep 1; done
wait "$DAEMON_PID"
RC=$?
echo "Native Owner beendet (rc=$RC). Letzte Logzeilen:" >&2
tail -80 "${TMPDIR:-/tmp}/xensonar-4009-daemon.log" >&2 || true
exit "$RC"
