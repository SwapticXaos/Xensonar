#!/usr/bin/env bash
# Measure live Snap Store xdelta3 delta availability and size for xensonar.
# Usage: tools/snap/measure-delta.sh [FROM_REVISION] [TARGET_CHANNEL]
set -euo pipefail

SNAP_NAME="${SNAP_NAME:-xensonar}"
ARCH="${SNAP_ARCH:-amd64}"
FROM_REV="${1:-}"
TARGET_CHANNEL="${2:-latest/edge}"

info_json=$(curl -fsSL -H "Snap-Device-Series: 16" "https://api.snapcraft.io/v2/snaps/info/${SNAP_NAME}")
snap_id=$(jq -er '."snap-id"' <<< "$info_json")

if [[ -z "$FROM_REV" ]]; then
  FROM_REV=$(jq -er --arg arch "$ARCH" '[."channel-map"[] | select(.channel.architecture == $arch and .channel.name == "stable")] | first | .revision' <<< "$info_json")
fi

payload=$(jq -n \
  --arg snap_id "$snap_id" \
  --arg channel "$TARGET_CHANNEL" \
  --argjson from_rev "$FROM_REV" \
  '{
    context: [{"instance-key": "delta-probe", "snap-id": $snap_id, "tracking-channel": $channel, "revision": $from_rev}],
    actions: [{"action": "refresh", "instance-key": "delta-probe", "snap-id": $snap_id, "channel": $channel}],
    fields: ["download", "revision", "version"]
  }')

resp=$(curl -fsSL -X POST "https://api.snapcraft.io/v2/snaps/refresh" \
  -H "Snap-Device-Series: 16" \
  -H "Snap-Device-Architecture: ${ARCH}" \
  -H "Snap-Accept-Delta-Format: xdelta3" \
  -H "Content-Type: application/json" \
  -d "$payload")

jq -r --argjson from_rev "$FROM_REV" --arg channel "$TARGET_CHANNEL" '
  .results[0] as $r |
  if $r.result != "refresh" then
    "No refresh available for revision \($from_rev) -> \($channel) (result: \($r.result // "none"))"
  else
    ($r.snap.download.size) as $full |
    ($r.snap.download.deltas // [] | first) as $d |
    "Snap: \($r.name) (\($channel)) rev \($from_rev) -> rev \($r.snap.revision) (\($r.snap.version))",
    "Full size: \($full) bytes (\(($full / 1048576 * 100 | round) / 100) MiB)",
    if $d then
      "Delta (\($d.format)): \($d.size) bytes (\(($d.size / 1048576 * 100 | round) / 100) MiB) — \(($d.size / $full * 1000 | round) / 10)% of full (\(((1 - $d.size / $full) * 1000 | round) / 10)% saved)"
    else
      "Delta: none available yet (Store may still be generating xdelta3)"
    end
  end
' <<< "$resp"
