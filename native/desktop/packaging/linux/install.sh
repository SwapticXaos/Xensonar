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
OLD_VER=""
OLD_BUILD=""
OLD_LABEL=""
if [ -f "${DST_BIN}" ]; then
  HAS_EXISTING=1
  if [ -f "${APP_DIR}/VERSION.txt" ]; then
    OLD_VER="$(sed -n 's/^VERSION=//p' "${APP_DIR}/VERSION.txt" | head -n1)"
    OLD_BUILD="$(sed -n 's/^BUILD_ID=//p' "${APP_DIR}/VERSION.txt" | head -n1)"
  fi
  [ -z "${OLD_VER}" ] && OLD_VER="$(cat "${APP_DIR}/version.txt" 2>/dev/null || true)"
  [ -z "${OLD_BUILD}" ] && OLD_BUILD="$(cat "${APP_DIR}/build.txt" 2>/dev/null || true)"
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

GUI_TOOL=""
if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
  if command -v zenity >/dev/null 2>&1; then
    GUI_TOOL="zenity"
  elif command -v kdialog >/dev/null 2>&1; then
    GUI_TOOL="kdialog"
  elif command -v yad >/dev/null 2>&1; then
    GUI_TOOL="yad"
  fi
fi

gui_confirm() {
  local title="$1" msg="$2" ok_label="$3"
  case "${GUI_TOOL}" in
    zenity)
      zenity --question --title="${title}" --text="${msg}" --ok-label="${ok_label}" --cancel-label="Cancel" --width=460 2>/dev/null
      return $?
      ;;
    kdialog)
      kdialog --title "${title}" --yes-label "${ok_label}" --no-label "Cancel" --yesno "${msg}" 2>/dev/null
      return $?
      ;;
    yad)
      yad --question --title="${title}" --text="${msg}" --button="${ok_label}:0" --button="Cancel:1" --width=460 2>/dev/null
      return $?
      ;;
    *)
      return 2
      ;;
  esac
}

gui_info() {
  local title="$1" msg="$2"
  case "${GUI_TOOL}" in
    zenity)  zenity --info --title="${title}" --text="${msg}" --width=420 2>/dev/null || true ;;
    kdialog) kdialog --title "${title}" --msgbox "${msg}" 2>/dev/null || true ;;
    yad)     yad --info --title="${title}" --text="${msg}" --width=420 2>/dev/null || true ;;
    *)
      if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v notify-send >/dev/null 2>&1; then
        notify-send -a "XenSonar" "${title}" "${msg}" 2>/dev/null || true
      fi
      printf '%s\n' "${msg}"
      ;;
  esac
}

gui_warn() {
  local title="$1" msg="$2"
  case "${GUI_TOOL}" in
    zenity)  zenity --warning --title="${title}" --text="${msg}" --width=420 2>/dev/null || true ;;
    kdialog) kdialog --title "${title}" --sorry "${msg}" 2>/dev/null || true ;;
    yad)     yad --warning --title="${title}" --text="${msg}" --width=420 2>/dev/null || true ;;
    *)
      if [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ] && command -v notify-send >/dev/null 2>&1; then
        notify-send -u critical -a "XenSonar" "${title}" "${msg}" 2>/dev/null || true
      fi
      echo "${msg}" >&2
      ;;
  esac
}

# Prevent two concurrent installs/updates (or an in-app update + install.sh) from colliding.
mkdir -p "${XEN_DATA_DIR}"
LOCK_HELD=0
# Fail closed when flock is unavailable. The same persistent inode is used by
# the Electron updater and C++ integration; do not truncate or unlink it.
if ! command -v flock >/dev/null 2>&1; then
  gui_warn "XenSonar update lock unavailable" "The Linux flock utility is required to install safely."
  exit 1
fi
if command -v flock >/dev/null 2>&1; then
  exec 9>>"${LOCK_FILE}"
  if ! flock -n 9; then
    BUSY_MSG="Another XenSonar installation or update is already in progress. Please wait until it finishes."
    if [ "${AUTO_YES}" -eq 0 ] && [ -n "${GUI_TOOL}" ]; then
      gui_warn "XenSonar update already running" "${BUSY_MSG}"
    else
      echo "${BUSY_MSG}" >&2
    fi
    exit 1
  fi
  LOCK_HELD=1
fi

TMP_BIN=""
TMP_DESKTOP=""
TMP_RT=""
OLD_RT=""
cleanup_tmp() {
  [ -n "${TMP_BIN}" ] && rm -f "${TMP_BIN}" 2>/dev/null || true
  [ -n "${TMP_DESKTOP}" ] && rm -f "${TMP_DESKTOP}" 2>/dev/null || true
  [ -n "${TMP_RT}" ] && rm -rf "${TMP_RT}" 2>/dev/null || true
  # Transactional recovery: if runtime swap was interrupted after moving runtime -> OLD_RT, restore it.
  if [ -n "${OLD_RT}" ] && [ -d "${OLD_RT}" ] && [ ! -d "${APP_DIR}/runtime" ]; then
    mv -f "${OLD_RT}" "${APP_DIR}/runtime" 2>/dev/null || true
  fi
  [ -n "${OLD_RT}" ] && rm -rf "${OLD_RT}" 2>/dev/null || true
  if [ "${LOCK_HELD:-0}" -eq 1 ]; then
    flock -u 9 2>/dev/null || true
    exec 9>&- 2>/dev/null || true
    LOCK_HELD=0
  fi
}
trap cleanup_tmp EXIT

if [ "${HAS_EXISTING}" -eq 1 ]; then
  TITLE="Replace XenSonar in your applications?"
  MSG="Installed version: ${OLD_LABEL}"$'\n'"This folder:       ${NEW_LABEL}"$'\n\n'"Replace your installed XenSonar with ${NEW_LABEL}?"$'\n'"Your settings, projects, rack and plug-ins will be kept.${DEB_NOTE}"
  OK_LABEL="Replace"
else
  TITLE="Install XenSonar?"
  MSG="Install XenSonar ${NEW_LABEL} into your applications menu?"$'\n\n'"It is copied into ${APP_DIR} (no password needed). Afterwards you can delete this downloaded folder.${DEB_NOTE}"
  OK_LABEL="Install"
fi

if [ "${AUTO_YES}" -eq 0 ]; then
  if [ -n "${GUI_TOOL}" ]; then
    if ! gui_confirm "${TITLE}" "${MSG}" "${OK_LABEL}"; then
      exit 0
    fi
  elif [ -t 0 ]; then
    printf '%s\n\n%s\n\nContinue? [Y/n] ' "${TITLE}" "${MSG}"
    read -r reply || exit 0
    case "${reply}" in
      n|N|no|NO) exit 0 ;;
    esac
  fi
  # Non-interactive double-click on desktops without zenity/kdialog/yad proceeds smoothly instead of aborting!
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

# Close any running XenSonar instance cleanly (scoped to current user, including the Chromium/Electron process
# whose comm is "electron" rather than "XenSonar") and wait for audio/Chromium locks to release.
STILL_RUNNING=0
CUR_UID="$(id -u)"
xensonar_procs_running() {
  pgrep -u "${CUR_UID}" -x XenSonar >/dev/null 2>&1 \
    || pgrep -u "${CUR_UID}" -x XenSonar-Engine >/dev/null 2>&1 \
    || pgrep -u "${CUR_UID}" -f -- "--class=XenSonar([[:space:]]|$)" >/dev/null 2>&1
}
if command -v pgrep >/dev/null 2>&1 && xensonar_procs_running; then
  pkill -TERM -u "${CUR_UID}" -x XenSonar >/dev/null 2>&1 || true
  pkill -TERM -u "${CUR_UID}" -x XenSonar-Engine >/dev/null 2>&1 || true
  pkill -TERM -u "${CUR_UID}" -f -- "--class=XenSonar([[:space:]]|$)" >/dev/null 2>&1 || true
  for _ in $(seq 1 30); do
    if ! xensonar_procs_running; then
      break
    fi
    sleep 0.5
  done
  if xensonar_procs_running; then
    STILL_RUNNING=1
  else
    # Brief settle beat for child processes, loopback socket, and PipeWire/ALSA handles.
    sleep 0.4
  fi
fi

ICON_THEME_DIR="${DATA_HOME}/icons/hicolor/512x512/apps"
USER_BIN_DIR="${HOME}/.local/bin"
mkdir -p "${APP_DIR}" "${DESKTOP_DIR}" "${ICON_THEME_DIR}" "${USER_BIN_DIR}"
if [ -d "${SCRIPT_DIR}/runtime" ]; then
  TMP_RT="${APP_DIR}/runtime.new.$$"
  OLD_RT="${APP_DIR}/runtime.old.$$"
  rm -rf "${TMP_RT}" "${OLD_RT}"
  cp -a "${SCRIPT_DIR}/runtime" "${TMP_RT}"
  [ -d "${APP_DIR}/runtime" ] && mv -f "${APP_DIR}/runtime" "${OLD_RT}"
  mv -f "${TMP_RT}" "${APP_DIR}/runtime"
  TMP_RT=""
  rm -rf "${OLD_RT}"
  OLD_RT=""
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
  cp -f "${SRC_ICON}" "${ICON_THEME_DIR}/xensonar.png"
  if command -v gtk-update-icon-cache >/dev/null 2>&1; then
    gtk-update-icon-cache -q -t -f "${DATA_HOME}/icons/hicolor" >/dev/null 2>&1 || true
  fi
fi

# Convenience CLI symlink (~/.local/bin/xensonar) and safe beginner uninstaller (preserves user data/projects)
ln -sfn "${DST_BIN}" "${USER_BIN_DIR}/xensonar"
cat > "${APP_DIR}/uninstall.sh" <<UNEOF
#!/usr/bin/env bash
set -euo pipefail
LOCK_FILE="${LOCK_FILE}"
if command -v flock >/dev/null 2>&1 && [ -d "\$(dirname "\${LOCK_FILE}")" ]; then
  exec 9>>"\${LOCK_FILE}"
  if ! flock -n 9; then
    echo "Another XenSonar update or installation is running. Please try again shortly." >&2
    exit 1
  fi
fi
rm -rf "${APP_DIR}"
rm -f "${DESKTOP_FILE}" "${ICON_THEME_DIR}/xensonar.png" "${USER_BIN_DIR}/xensonar"
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q "${DESKTOP_DIR}" >/dev/null 2>&1 || true
fi
echo "XenSonar application removed. Your settings, projects, and rack in ${CONFIG_HOME}/XenSonar and ${XEN_DATA_DIR} were kept."
UNEOF
chmod 0755 "${APP_DIR}/uninstall.sh"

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

DONE_MSG="XenSonar ${NEW_LABEL} is now installed in your applications menu."$'\n'"Future updates can be installed in-app (~1.5–15 MB delta). You can safely delete this downloaded folder."
if [ "${STILL_RUNNING}" -eq 1 ]; then
  DONE_MSG="XenSonar ${NEW_LABEL} has been installed, but an earlier XenSonar instance is still closing."$'\n'"Please close it first and then start XenSonar from your applications menu."
elif [ "${NO_LAUNCH}" -eq 0 ]; then
  # Strip portable-folder env vars so the installed launcher binds strictly to ${APP_DIR}.
  nohup env -u XEN_ENGINE_BIN -u XEN_PORTABLE_DIR -u XEN_RUNTIME_DIR -u XEN_LAUNCHER_BIN -u XEN_UPDATE_ROLLBACK_ATTEMPTED \
    "${DST_BIN}" >/dev/null 2>&1 &
  disown || true
fi

if [ "${AUTO_YES}" -eq 0 ]; then
  gui_info "XenSonar installed" "${DONE_MSG}"
else
  printf '%s\n' "${DONE_MSG}"
fi
