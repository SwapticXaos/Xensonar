#!/usr/bin/env bash
set -euo pipefail

# Resolve real script directory even when invoked via /usr/bin/XenSonar symlink
SOURCE="${BASH_SOURCE[0]}"
while [ -L "${SOURCE}" ]; do
  DIR="$(cd -P "$(dirname "${SOURCE}")" && pwd)"
  SOURCE="$(readlink "${SOURCE}")"
  [[ "${SOURCE}" != /* ]] && SOURCE="${DIR}/${SOURCE}"
done
SCRIPT_DIR="$(cd -P "$(dirname "${SOURCE}")" && pwd)"

# Locate Electron runtime directory (portable layout: ./runtime or ./app, system .deb layout: /opt/xensonar)
if [ -x "${SCRIPT_DIR}/runtime/electron" ]; then
  RUNTIME_DIR="${SCRIPT_DIR}/runtime"
elif [ -x "${SCRIPT_DIR}/app/electron" ]; then
  RUNTIME_DIR="${SCRIPT_DIR}/app"
elif [ -x "${SCRIPT_DIR}/electron" ]; then
  RUNTIME_DIR="${SCRIPT_DIR}"
elif [ -x "/opt/xensonar/electron" ]; then
  RUNTIME_DIR="/opt/xensonar"
else
  echo "XenSonar Chromium runtime not found near ${SCRIPT_DIR}." >&2
  exit 1
fi

APP_PATH="${RUNTIME_DIR}/resources/app"
ENGINE_BIN="${RUNTIME_DIR}/resources/engine/XenSonar-Engine"
export XEN_ENGINE_BIN="${XEN_ENGINE_BIN:-${ENGINE_BIN}}"

# Low-latency Linux desktop audio defaults (PipeWire 256@48kHz = 5.33ms quantum, PulseAudio 12ms).
# Always respects explicit user overrides and stays untouched during headless CI self-tests.
if [ -z "${XEN_DESKTOP_SELFTEST:-}" ]; then
  export PIPEWIRE_LATENCY="${PIPEWIRE_LATENCY:-256/48000}"
  export PULSE_LATENCY_MSEC="${PULSE_LATENCY_MSEC:-12}"
fi

# Use Chromium's setuid sandbox when properly configured (root:root 4755 in .deb);
# in portable installs or restricted user-namespace environments, fall back cleanly to --no-sandbox
# (safe here because XenSonar only loads its own local 127.0.0.1 studio document).
EXTRA_FLAGS=()
SANDBOX_BIN="${RUNTIME_DIR}/chrome-sandbox"
if [ -n "${XEN_DESKTOP_SELFTEST:-}" ]; then
  EXTRA_FLAGS+=(--no-sandbox)
elif [ ! -u "${SANDBOX_BIN}" ] || [ "$(stat -c '%u' "${SANDBOX_BIN}" 2>/dev/null || echo 1)" != "0" ]; then
  EXTRA_FLAGS+=(--no-sandbox)
fi

exec "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" --class=XenSonar "${APP_PATH}" "$@"
