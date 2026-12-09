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
APP_DIR="${DATA_HOME}/XenSonar/app"
DST_BIN="${APP_DIR}/XenSonar"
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

# Close any running XenSonar instance cleanly so the newly installed build actually starts.
if pgrep -x XenSonar >/dev/null 2>&1; then
  pkill -TERM -x XenSonar >/dev/null 2>&1 || true
  for _ in 1 2 3 4 5 6; do
    pgrep -x XenSonar >/dev/null 2>&1 || break
    sleep 0.4
  done
fi

mkdir -p "${APP_DIR}" "${DESKTOP_DIR}"
cp -f "${SRC_BIN}" "${APP_DIR}/XenSonar.new"
chmod 0755 "${APP_DIR}/XenSonar.new"
mv -f "${APP_DIR}/XenSonar.new" "${DST_BIN}"

ICON_PATH="${APP_DIR}/xensonar.png"
if [ -f "${SRC_ICON}" ]; then
  ICON_HASH="$(sha256sum "${SRC_ICON}" | cut -c1-8)"
  rm -f "${APP_DIR}"/xensonar*.png
  ICON_PATH="${APP_DIR}/xensonar-${ICON_HASH}.png"
  cp -f "${SRC_ICON}" "${ICON_PATH}"
fi

printf '%s\n' "${NEW_VER}" > "${APP_DIR}/version.txt"
printf '%s\n' "${NEW_BUILD:-${NEW_VER}}" > "${APP_DIR}/build.txt"
rm -f "${CONFIG_HOME}/XenSonar/integration.txt"

cat > "${DESKTOP_FILE}" <<EOF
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
chmod 0755 "${DESKTOP_FILE}"

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q "${DESKTOP_DIR}" >/dev/null 2>&1 || true
fi

DONE_MSG="XenSonar ${NEW_LABEL} is now installed in your applications menu."$'\n'"You can safely delete this downloaded folder."
if [ "${NO_LAUNCH}" -eq 0 ]; then
  nohup "${DST_BIN}" >/dev/null 2>&1 &
  disown || true
fi

if [ "${AUTO_YES}" -eq 0 ] && [ "${USE_GUI}" -eq 1 ]; then
  zenity --info --title="XenSonar updated" --text="${DONE_MSG}" --width=420 2>/dev/null || true
else
  printf '%s\n' "${DONE_MSG}"
fi
