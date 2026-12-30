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
# Always resolve the sibling bundled engine for this installation (prevents a portable
# ~/Downloads launcher from leaking its XEN_ENGINE_BIN into an installed copy after install.sh).
export XEN_ENGINE_BIN="${XEN_ENGINE_BIN_OVERRIDE:-${ENGINE_BIN}}"
export XEN_PORTABLE_DIR="${SCRIPT_DIR}"
export XEN_RUNTIME_DIR="${RUNTIME_DIR}"
export XEN_LAUNCHER_BIN="${SCRIPT_DIR}/XenSonar"

# Linux desktop Web Audio buffer configuration (user-configurable via Native -> Output buffer).
# Default 512 frames (10.7 ms PipeWire) keeps Live Room keyboard direct and responsive while
# Chromium negotiates larger per-stream buffers (150 ms) for Wave Editor & Forge playback.
# Always respects explicit user env overrides and saved audio-buffer-frames.txt choices.
if [ -z "${XEN_DESKTOP_SELFTEST:-}" ]; then
  XEN_CFG_HOME="${XDG_CONFIG_HOME:-${HOME}/.config}"
  BUF_FILE="${XEN_CFG_HOME}/XenSonar/audio-buffer-frames.txt"
  BUF_FRAMES="${XEN_AUDIO_BUFFER_FRAMES:-512}"
  if [ -z "${XEN_AUDIO_BUFFER_FRAMES:-}" ] && [ -f "${BUF_FILE}" ]; then
    SAVED_BUF="$(tr -dc '0-9' < "${BUF_FILE}" 2>/dev/null | head -c 5 || true)"
    case "${SAVED_BUF}" in
      256|512|1024|2048) BUF_FRAMES="${SAVED_BUF}" ;;
    esac
  fi
  case "${BUF_FRAMES}" in
    256)  PW_LAT="256/48000";  PA_MS="12" ;;
    1024) PW_LAT="1024/48000"; PA_MS="45" ;;
    2048) PW_LAT="2048/48000"; PA_MS="85" ;;
    *)    BUF_FRAMES="512"; PW_LAT="512/48000"; PA_MS="25" ;;
  esac
  if [ -z "${PULSE_LATENCY_MSEC:-}" ]; then
    export XEN_LAUNCHER_PULSE_AUTO=1
  fi
  export XEN_AUDIO_BUFFER_FRAMES="${BUF_FRAMES}"
  export PIPEWIRE_LATENCY="${PIPEWIRE_LATENCY:-${PW_LAT}}"
  export PULSE_LATENCY_MSEC="${PULSE_LATENCY_MSEC:-${PA_MS}}"
fi

# Beginner-friendly preflight: detect missing system shared libraries before launch
# (skipped inside immutable Snap confinement where core24/gnome content snaps supply all libs)
if [ -z "${XEN_DESKTOP_SELFTEST:-}" ] && [ -z "${SNAP:-}" ] && command -v ldd >/dev/null 2>&1; then
  MISSING_LIBS=""
  for bin_check in "${RUNTIME_DIR}/electron" "${ENGINE_BIN}"; do
    if [ -x "${bin_check}" ]; then
      miss="$(ldd "${bin_check}" 2>/dev/null | awk '/=> not found/{print $1}' | sort -u | tr '\n' ' ' || true)"
      [ -n "${miss}" ] && MISSING_LIBS="${MISSING_LIBS}${miss}"
    fi
  done
  if [ -n "${MISSING_LIBS}" ]; then
    MISS_MSG="XenSonar cannot start because required system libraries are missing: ${MISSING_LIBS}

Install them with:
  Ubuntu/Debian: sudo apt install libgtk-3-0 libnss3 libgbm1 libasound2 libatk-bridge2.0-0 libcups2 libxkbcommon0
  Fedora:        sudo dnf install gtk3 nss mesa-libgbm alsa-lib at-spi2-atk cups-libs libxkbcommon
  Arch:          sudo pacman -S gtk3 nss mesa alsa-lib at-spi2-core libcups libxkbcommon"
    if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
      if command -v zenity >/dev/null 2>&1; then
        zenity --error --title="XenSonar — Missing System Libraries" --text="${MISS_MSG}" --width=500 2>/dev/null || true
      elif command -v kdialog >/dev/null 2>&1; then
        kdialog --title "XenSonar — Missing System Libraries" --error "${MISS_MSG}" 2>/dev/null || true
      fi
    fi
    echo "${MISS_MSG}" >&2
    exit 1
  fi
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

try_shell_rollback_pending_update() {
  local res_dir="${RUNTIME_DIR}/resources"
  local pending="${res_dir}/.pending-update.json"
  local backup="${res_dir}/.backup.prev"
  if [ "${XEN_UPDATE_ROLLBACK_ATTEMPTED:-0}" = "1" ] || [ ! -f "${pending}" ] || [ ! -d "${backup}" ]; then
    return 1
  fi
  echo "XenSonar detected an immediate boot crash with a pending delta update; restoring backup..." >&2
  # Prefer running updater_core.js from the known-good backup (using Electron as Node), falling back to shell restore.
  local backup_core="${backup}/res/app/updater_core.js"
  if [ -f "${backup_core}" ]; then
    ELECTRON_RUN_AS_NODE=1 "${RUNTIME_DIR}/electron" -e \
      "const u=require(process.argv[1]); const r=u.rollbackUpdateTransaction({resDir:process.argv[2],rootDir:process.argv[3]}); process.exit(r && r.rolledBack ? 0 : 1);" \
      "${backup_core}" "${res_dir}" "${SCRIPT_DIR}" >/dev/null 2>&1 && return 0
  fi
  local restored=0
  if [ -d "${backup}/res/app" ]; then
    rm -rf "${res_dir}/app.broken.$$" 2>/dev/null || true
    [ -d "${res_dir}/app" ] && mv -f "${res_dir}/app" "${res_dir}/app.broken.$$" 2>/dev/null || true
    mv -f "${backup}/res/app" "${res_dir}/app" 2>/dev/null && restored=1 || true
    rm -rf "${res_dir}/app.broken.$$" 2>/dev/null || true
  fi
  if [ -d "${backup}/res/web" ]; then
    rm -rf "${res_dir}/web.broken.$$" 2>/dev/null || true
    [ -d "${res_dir}/web" ] && mv -f "${res_dir}/web" "${res_dir}/web.broken.$$" 2>/dev/null || true
    mv -f "${backup}/res/web" "${res_dir}/web" 2>/dev/null && restored=1 || true
    rm -rf "${res_dir}/web.broken.$$" 2>/dev/null || true
  fi
  if [ -f "${backup}/res/engine/XenSonar-Engine" ]; then
    mkdir -p "${res_dir}/engine" 2>/dev/null || true
    mv -f "${backup}/res/engine/XenSonar-Engine" "${res_dir}/engine/XenSonar-Engine" 2>/dev/null && restored=1 || true
    chmod +x "${res_dir}/engine/XenSonar-Engine" 2>/dev/null || true
  fi
  for meta_file in VERSION.txt version.txt build.txt; do
    if [ -f "${backup}/root/${meta_file}" ]; then
      cp -f "${backup}/root/${meta_file}" "${SCRIPT_DIR}/${meta_file}" 2>/dev/null || true
    fi
  done
  if [ "${restored}" = "1" ]; then
    rm -f "${pending}" 2>/dev/null || true
    return 0
  fi
  return 1
}

is_crash_exit() {
  local code="${1:-0}"
  # 0 = clean exit, 130 = SIGINT, 143 = SIGTERM (never trigger GPU fallback or rollback on intentional termination)
  [ "${code}" -ne 0 ] && [ "${code}" -ne 130 ] && [ "${code}" -ne 143 ]
}

# Match Electron's Wayland app_id and X11 WM_CLASS separately for Snap vs Desktop so both can stay open side-by-side with distinct dock icons
if [ -n "${SNAP:-}" ] && [ -n "${SNAP_NAME:-}" ]; then
  export CHROME_DESKTOP="${CHROME_DESKTOP:-${SNAP_NAME}_xensonar.desktop}"
  XEN_WM_CLASS="XenSonar-Snap"
else
  export CHROME_DESKTOP="${CHROME_DESKTOP:-xensonar.desktop}"
  XEN_WM_CLASS="XenSonar"
fi

# Self-healing GPU fallback + pre-Electron pending-update rollback:
# if Electron crashes within 3 seconds on an unsupported Linux GPU driver, retry once with software rendering;
# if a freshly applied delta update crashes before main.js can boot, restore .backup.prev and retry once.
if [ -n "${XEN_DESKTOP_SELFTEST:-}" ]; then
  exec "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
fi

if [ "${XEN_DISABLE_GPU:-0}" = "1" ]; then
  START_TS="$(date +%s)"
  set +e
  "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
  EXIT_CODE=$?
  set -e
  ELAPSED="$(( $(date +%s) - START_TS ))"
  if is_crash_exit "${EXIT_CODE}" && [ "${ELAPSED}" -lt 5 ] && try_shell_rollback_pending_update; then
    export XEN_UPDATE_ROLLBACK_ATTEMPTED=1
    exec "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
  fi
  exit "${EXIT_CODE}"
fi

START_TS="$(date +%s)"
set +e
"${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
EXIT_CODE=$?
set -e
ELAPSED="$(( $(date +%s) - START_TS ))"
if is_crash_exit "${EXIT_CODE}" && [ "${ELAPSED}" -lt 3 ]; then
  echo "XenSonar GPU startup exited early (code=${EXIT_CODE}); retrying with software GPU fallback..." >&2
  export XEN_DISABLE_GPU=1
  RETRY_TS="$(date +%s)"
  set +e
  "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
  EXIT_CODE=$?
  set -e
  RETRY_ELAPSED="$(( $(date +%s) - RETRY_TS ))"
  if is_crash_exit "${EXIT_CODE}" && [ "${RETRY_ELAPSED}" -lt 5 ] && try_shell_rollback_pending_update; then
    export XEN_UPDATE_ROLLBACK_ATTEMPTED=1
    exec "${RUNTIME_DIR}/electron" "${EXTRA_FLAGS[@]}" "--class=${XEN_WM_CLASS}" "${APP_PATH}" "$@"
  fi
fi
exit "${EXIT_CODE}"
