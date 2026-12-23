#!/bin/sh
set -eu

export XDG_CONFIG_HOME="$SNAP_USER_DATA/.config"
export XDG_CACHE_HOME="$SNAP_USER_COMMON/.cache"
export XDG_DATA_HOME="$SNAP_USER_DATA/.local/share"
export XDG_DATA_DIRS="$SNAP/usr/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
export GDK_BACKEND=x11
export LD_LIBRARY_PATH="$SNAP/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
export FONTCONFIG_PATH="$SNAP/etc/fonts"
export ALSA_CONFIG_PATH="$SNAP/usr/share/alsa/alsa.conf"
export ALSA_PLUGIN_DIR="$SNAP/usr/lib/x86_64-linux-gnu/alsa-lib"

# The system PulseAudio or PipeWire-Pulse socket lives outside the snap's runtime directory.
if [ -z "${PULSE_SERVER:-}" ] && [ -n "${XDG_RUNTIME_DIR:-}" ] && [ -S "$XDG_RUNTIME_DIR/../pulse/native" ]; then
  export PULSE_SERVER="unix:$XDG_RUNTIME_DIR/../pulse/native"
fi

mkdir -p "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_DATA_HOME"
exec "$SNAP/opt/xensonar/XenSonar" --ozone-platform=x11 "$@"
