#!/usr/bin/env bash
# Stage the same Electron and audio binaries as a tested CI-built Linux package.
set -euo pipefail

if [[ $# != 2 ]]; then
  echo "Usage: $0 Xensonar-Desktop-Linux-amd64.deb OUTPUT_DIRECTORY" >&2
  exit 2
fi
package=$1
output=$2
[[ $(dpkg-deb --field "$package" Package) == xensonar &&
   $(dpkg-deb --field "$package" Architecture) == amd64 ]] || {
  echo "Expected a XenSonar amd64 .deb" >&2
  exit 1
}
version=$(dpkg-deb --field "$package" Version)
[[ $version =~ ^[0-9][A-Za-z0-9.+~-]{0,31}$ ]] || {
  echo "Version cannot be used in Snap metadata: $version" >&2
  exit 1
}
if [[ -e "$output" ]]; then
  echo "Choose a new staging directory: $output" >&2
  exit 1
fi

temporary=$(mktemp -d)
trap 'rm -rf -- "$temporary"' EXIT
dpkg-deb --extract "$package" "$temporary/deb"
runtime="$temporary/deb/opt/xensonar"
engine="$runtime/resources/engine/XenSonar-Engine"
[[ -x "$runtime/electron" && -x "$engine" &&
   -f "$runtime/resources/app/main.js" &&
   -f "$runtime/resources/app/build-meta.json" &&
   -x "$temporary/deb/usr/bin/XenSonar" &&
   -f "$temporary/deb/usr/share/doc/xensonar/LICENSE.md" ]] || {
  echo "Expected the Electron desktop layout and licensing files" >&2
  exit 1
}

mkdir -p "$output/opt" "$output/bin" "$output/usr/share/doc"
mv "$runtime" "$output/opt/xensonar"
# Keep English and German Chromium UI locales in the Snap payload (~7 MiB saved uncompressed).
if [[ -d "$output/opt/xensonar/locales" ]]; then
  find "$output/opt/xensonar/locales" -maxdepth 1 -type f -name '*.pak' \
    ! -name 'en-US.pak' ! -name 'en-GB.pak' ! -name 'de.pak' -delete
fi
snap_icon="$(dirname "$0")/../../../../snap/gui/icon.png"
if [[ -f "$snap_icon" ]]; then
  if [[ -d "$output/opt/xensonar/resources/app/resources" ]]; then
    install -m 0644 "$snap_icon" "$output/opt/xensonar/resources/app/resources/icon.png"
  fi
  if [[ -d "$output/opt/xensonar/resources/Resources" ]]; then
    install -m 0644 "$snap_icon" "$output/opt/xensonar/resources/Resources/icon.png"
  fi
  if [[ -f "$output/opt/xensonar/xensonar.png" ]]; then
    install -m 0644 "$snap_icon" "$output/opt/xensonar/xensonar.png"
  fi
fi
mv "$temporary/deb/usr/share/doc/xensonar" "$output/usr/share/doc/xensonar"
install -m 0755 "$temporary/deb/usr/bin/XenSonar" "$output/opt/xensonar/XenSonar"
# Strict snap confinement does not use the .deb package's setuid sandbox helper.
chmod 0755 "$output/opt/xensonar/chrome-sandbox"
install -m 0755 "$(dirname "$0")/launch.sh" "$output/bin/xensonar"
printf '%s\n' "$version" > "$output/package-version"
printf 'Staged XenSonar %s (amd64) in %s\n' "$version" "$output"
