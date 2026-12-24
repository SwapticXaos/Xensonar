#!/bin/sh
set -eu

export XDG_CONFIG_HOME="$SNAP_USER_DATA/.config"
export XDG_CACHE_HOME="$SNAP_USER_COMMON/.cache"
export XDG_DATA_HOME="$SNAP_USER_DATA/.local/share"
export XDG_DATA_DIRS="${XDG_DATA_DIRS:+$XDG_DATA_DIRS:}$SNAP/usr/share"
export GDK_BACKEND=x11
# Preserve gpu-2404-wrapper and desktop-launch library search order; append snap-local audio/NSS libs.
export LD_LIBRARY_PATH="${LD_LIBRARY_PATH:+$LD_LIBRARY_PATH:}$SNAP/usr/lib/x86_64-linux-gnu:$SNAP/usr/lib/x86_64-linux-gnu/pulseaudio"
if [ -z "${FONTCONFIG_PATH:-}" ] && [ -d "$SNAP/etc/fonts" ]; then
  export FONTCONFIG_PATH="$SNAP/etc/fonts"
fi
if [ -f "$SNAP/usr/share/alsa/alsa.conf" ]; then
  export ALSA_CONFIG_PATH="$SNAP/usr/share/alsa/alsa.conf"
elif [ -f "$SNAP/gnome-platform/usr/share/alsa/alsa.conf" ]; then
  export ALSA_CONFIG_PATH="$SNAP/gnome-platform/usr/share/alsa/alsa.conf"
fi
if [ -d "$SNAP/usr/lib/x86_64-linux-gnu/alsa-lib" ]; then
  export ALSA_PLUGIN_DIR="$SNAP/usr/lib/x86_64-linux-gnu/alsa-lib"
fi

# The system PulseAudio or PipeWire-Pulse socket lives outside the snap's runtime directory.
if [ -z "${PULSE_SERVER:-}" ] && [ -n "${XDG_RUNTIME_DIR:-}" ] && [ -S "$XDG_RUNTIME_DIR/../pulse/native" ]; then
  export PULSE_SERVER="unix:$XDG_RUNTIME_DIR/../pulse/native"
fi

export CHROME_DESKTOP="${CHROME_DESKTOP:-${SNAP_NAME:-xensonar}_xensonar.desktop}"
mkdir -p "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_DATA_HOME"
exec "$SNAP/opt/xensonar/XenSonar" --ozone-platform=x11 "$@"
