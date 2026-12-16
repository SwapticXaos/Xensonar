#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SRC_BIN="${SCRIPT_DIR}/XenSonar"
SRC_ICON="${SCRIPT_DIR}/xensonar.png"

if [ ! -f "${SRC_BIN}" ]; then
  echo "XenSonar binary not found next to install.sh (${SRC_BIN})." >&2
  exit 1
fi

NEW_VER="unknown"
NEW_BUILD=""
if [ -f "${SCRIPT_DIR}/VERSION.txt" ]; then
  NEW_VER="$(sed -n 's/^VERSION=//p' "${SCRIPT_DIR}/VERSION.txt" | head -n1)"
  NEW_BUILD="$(sed -n 's/^BUILD_ID=//p' "${SCRIPT_DIR}/VERSION.txt" | head -n1)"
fi
NEW_LABEL="${NEW_VER}"
if [ -n "${NEW_BUILD}" ] && [ "${NEW_BUILD}" != "${NEW_VER}" ]; then
  NEW_LABEL="${NEW_VER} (${NEW_BUILD})"
fi

DATA_HOME="${XDG_DATA_HOME:-${HOME}/.local/share}"
CONFIG_HOME="${XDG_CONFIG_HOME:-${HOME}/.config}"
XEN_DATA_DIR="${DATA_HOME}/XenSonar"
APP_DIR="${XEN_DATA_DIR}/app"
DST_BIN="${APP_DIR}/XenSonar"
LOCK_FILE="${XEN_DATA_DIR}/.update.lock"
DESKTOP_DIR="${DATA_HOME}/applications"
DESKTOP_FILE="${DESKTOP_DIR}/xensonar.desktop"

HAS_EXISTING=0
OLD_LABEL=""
if [ -f "${DST_BIN}" ]; then
  HAS_EXISTING=1
  OLD_VER="$(cat "${APP_DIR}/version.txt" 2>/dev/null || true)"
  OLD_BUILD="$(cat "${APP_DIR}/build.txt" 2>/dev/null || true)"
  OLD_LABEL="${OLD_VER:-earlier installation}"
  if [ -n "${OLD_BUILD}" ] && [ "${OLD_BUILD}" != "${OLD_VER}" ]; then
    OLD_LABEL="${OLD_LABEL} (${OLD_BUILD})"
  fi
fi

DEB_NOTE=""
if [ -x /usr/bin/XenSonar ]; then
  DEB_NOTE=$'\n\nNote: A system .deb package is also installed at /usr/bin/XenSonar.\nInstalling here makes your applications menu launch this version ('"${NEW_LABEL}"').'
fi

AUTO_YES=0
NO_LAUNCH=0
for arg in "$@"; do
  case "$arg" in
    --yes|-y) AUTO_YES=1 ;;
    --no-launch) NO_LAUNCH=1 ;;
  esac
done

USE_GUI=0
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v zenity >/dev/null 2>&1; then
  USE_GUI=1
fi

# Prevent two concurrent installs/updates (or an in-app update + install.sh) from colliding.
mkdir -p "${XEN_DATA_DIR}"
LOCK_HELD=0
if command -v flock >/dev/null 2>&1; then
  exec 9>"${LOCK_FILE}"
  if ! flock -n 9; then
    BUSY_MSG="Another XenSonar installation or update is already in progress. Please wait until it finishes."
    if [ "${AUTO_YES}" -eq 0 ] && [ "${USE_GUI}" -eq 1 ]; then
      zenity --warning --title="XenSonar update already running" --text="${BUSY_MSG}" --width=420 2>/dev/null || true
    else
      echo "${BUSY_MSG}" >&2
    fi
    exit 1
  fi
  LOCK_HELD=1
fi

TMP_BIN=""
TMP_DESKTOP=""
cleanup_tmp() {
  [ -n "${TMP_BIN}" ] && rm -f "${TMP_BIN}" 2>/dev/null || true
  [ -n "${TMP_DESKTOP}" ] && rm -f "${TMP_DESKTOP}" 2>/dev/null || true
}
trap cleanup_tmp EXIT

if [ "${HAS_EXISTING}" -eq 1 ]; then
  TITLE="Update XenSonar in your applications?"
  MSG="Installed version: ${OLD_LABEL}"$'\n'"New version:       ${NEW_LABEL}"$'\n\n'"Replace your installed XenSonar with ${NEW_LABEL}?"$'\n'"Your settings, projects, rack and plug-ins will be kept.${DEB_NOTE}"
  OK_LABEL="Replace"
else
  TITLE="Install XenSonar?"
  MSG="Install XenSonar ${NEW_LABEL} into your applications menu?"$'\n\n'"It is copied into ${APP_DIR} (no password needed). Afterwards you can delete this downloaded folder.${DEB_NOTE}"
  OK_LABEL="Install"
fi

if [ "${AUTO_YES}" -eq 0 ]; then
  if [ "${USE_GUI}" -eq 1 ]; then
    if ! zenity --question --title="${TITLE}" --text="${MSG}" --ok-label="${OK_LABEL}" --cancel-label="Cancel" --width=460 2>/dev/null; then
      exit 0
    fi
  else
    printf '%s\n\n%s\n\nContinue? [Y/n] ' "${TITLE}" "${MSG}"
    read -r reply || exit 0
    case "${reply}" in
      n|N|no|NO) exit 0 ;;
    esac
  fi
fi

# If triggered by the in-app "Replace" prompt in Electron, wait cleanly for the launching PID to exit first.
if [ -n "${XEN_REPLACE_WAIT_PID:-}" ] && [[ "${XEN_REPLACE_WAIT_PID}" =~ ^[0-9]+$ ]]; then
  for _ in $(seq 1 40); do
    if ! kill -0 "${XEN_REPLACE_WAIT_PID}" 2>/dev/null; then
      break
    fi
    sleep 0.25
  done
fi

# Close any running XenSonar instance cleanly and wait for it to finish releasing audio/Chromium handles
# before launching the updated build, so two instances never collide during startup.
STILL_RUNNING=0
if command -v pgrep >/dev/null 2>&1 && (pgrep -x XenSonar >/dev/null 2>&1 || pgrep -x XenSonar-Engine >/dev/null 2>&1); then
  pkill -TERM -x XenSonar >/dev/null 2>&1 || true
  pkill -TERM -x XenSonar-Engine >/dev/null 2>&1 || true
  for _ in $(seq 1 30); do
    if ! pgrep -x XenSonar >/dev/null 2>&1 && ! pgrep -x XenSonar-Engine >/dev/null 2>&1; then
      break
    fi
    sleep 0.5
  done
  if pgrep -x XenSonar >/dev/null 2>&1 || pgrep -x XenSonar-Engine >/dev/null 2>&1; then
    STILL_RUNNING=1
  else
    # Brief settle beat for child processes, loopback socket, and PipeWire/ALSA handles.
    sleep 0.4
  fi
fi

mkdir -p "${APP_DIR}" "${DESKTOP_DIR}"
if [ -d "${SCRIPT_DIR}/runtime" ]; then
  TMP_RT="${APP_DIR}/runtime.new.$$"
  rm -rf "${TMP_RT}"
  cp -a "${SCRIPT_DIR}/runtime" "${TMP_RT}"
  rm -rf "${APP_DIR}/runtime.old.$$"
  [ -d "${APP_DIR}/runtime" ] && mv -f "${APP_DIR}/runtime" "${APP_DIR}/runtime.old.$$"
  mv -f "${TMP_RT}" "${APP_DIR}/runtime"
  rm -rf "${APP_DIR}/runtime.old.$$"
fi
TMP_BIN="${APP_DIR}/XenSonar.new.$$"
cp -f "${SRC_BIN}" "${TMP_BIN}"
chmod 0755 "${TMP_BIN}"
mv -f "${TMP_BIN}" "${DST_BIN}"
TMP_BIN=""

ICON_PATH="${APP_DIR}/xensonar.png"
if [ -f "${SRC_ICON}" ]; then
  ICON_HASH="$(sha256sum "${SRC_ICON}" | cut -c1-8)"
  rm -f "${APP_DIR}"/xensonar*.png
  ICON_PATH="${APP_DIR}/xensonar-${ICON_HASH}.png"
  cp -f "${SRC_ICON}" "${ICON_PATH}"
fi

printf '%s\n' "${NEW_VER}" > "${APP_DIR}/version.txt"
printf '%s\n' "${NEW_BUILD:-${NEW_VER}}" > "${APP_DIR}/build.txt"
if [ -f "${SCRIPT_DIR}/VERSION.txt" ]; then
  cp -f "${SCRIPT_DIR}/VERSION.txt" "${APP_DIR}/VERSION.txt"
fi
rm -rf "${APP_DIR}/runtime/resources/web"
rm -f "${CONFIG_HOME}/XenSonar/integration.txt"

TMP_DESKTOP="${DESKTOP_FILE}.new.$$"
cat > "${TMP_DESKTOP}" <<EOF
[Desktop Entry]
Type=Application
Name=XenSonar
Comment=Microtonal instrument and spectral lab
Exec="${DST_BIN}"
Icon=${ICON_PATH}
Categories=AudioVideo;Audio;Music;
StartupWMClass=XenSonar
Terminal=false
EOF
chmod 0755 "${TMP_DESKTOP}"
mv -f "${TMP_DESKTOP}" "${DESKTOP_FILE}"
TMP_DESKTOP=""

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q "${DESKTOP_DIR}" >/dev/null 2>&1 || true
fi

# Release the update lock before spawning XenSonar so the child never inherits the lock FD.
if [ "${LOCK_HELD}" -eq 1 ]; then
  flock -u 9 2>/dev/null || true
  exec 9>&-
  LOCK_HELD=0
fi

DONE_MSG="XenSonar ${NEW_LABEL} is now installed in your applications menu."$'\n'"You can safely delete this downloaded folder."
if [ "${STILL_RUNNING}" -eq 1 ]; then
  DONE_MSG="XenSonar ${NEW_LABEL} has been installed, but an earlier XenSonar instance is still closing."$'\n'"Please close it first and then start XenSonar from your applications menu."
elif [ "${NO_LAUNCH}" -eq 0 ]; then
  nohup "${DST_BIN}" >/dev/null 2>&1 &
  disown || true
fi

if [ "${AUTO_YES}" -eq 0 ] && [ "${USE_GUI}" -eq 1 ]; then
  zenity --info --title="XenSonar updated" --text="${DONE_MSG}" --width=420 2>/dev/null || true
else
  printf '%s\n' "${DONE_MSG}"
fi
