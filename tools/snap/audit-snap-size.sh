#!/usr/bin/env bash
# Empirical Snap package size audit and WebKit2GTK regression gate.
# Usage:
#   tools/snap/audit-snap-size.sh <snap-file>
#   tools/snap/audit-snap-size.sh --from-listing <unsquashfs-ll-file> <compressed-bytes>
set -euo pipefail

mode="snap"
snap_file=""
listing_file=""
compressed_bytes=""

if [[ $# -eq 1 ]]; then
  snap_file=$1
  [[ -f "$snap_file" ]] || { echo "Snap file not found: $snap_file" >&2; exit 2; }
  command -v unsquashfs >/dev/null 2>&1 || { echo "unsquashfs is required to audit a .snap file" >&2; exit 2; }
  compressed_bytes=$(stat -c %s "$snap_file")
elif [[ $# -eq 3 && $1 == "--from-listing" ]]; then
  mode="listing"
  listing_file=$2
  compressed_bytes=$3
  [[ -f "$listing_file" ]] || { echo "Listing file not found: $listing_file" >&2; exit 2; }
  [[ "$compressed_bytes" =~ ^[0-9]+$ ]] || { echo "Expected integer compressed byte count: $compressed_bytes" >&2; exit 2; }
else
  echo "Usage: $0 <snap-file> | --from-listing <unsquashfs-ll-file> <compressed-bytes>" >&2
  exit 2
fi

warn_mib="${XEN_SNAP_WARN_MIB:-140}"
max_mib="${XEN_SNAP_MAX_MIB:-165}"

tmp_listing=""
if [[ "$mode" == "snap" ]]; then
  tmp_listing=$(mktemp)
  trap 'rm -f -- "$tmp_listing"' EXIT
  unsquashfs -ll "$snap_file" > "$tmp_listing"
  listing_file="$tmp_listing"
fi

python3 - "$listing_file" "$compressed_bytes" "$warn_mib" "$max_mib" "${snap_file:-$(basename "$listing_file")}" <<'PY'
import os
import re
import sys
from collections import defaultdict

listing_path, compressed_raw, warn_raw, max_raw, label = sys.argv[1:6]
compressed_bytes = int(compressed_raw)
warn_mib = float(warn_raw)
max_mib = float(max_raw)

# Parse `unsquashfs -ll` lines:
# -rwxr-xr-x root/root 123456 2026-12-23 12:00 squashfs-root/opt/xensonar/electron
# drwxr-xr-x root/root     99 2026-12-23 12:00 squashfs-root/usr/lib
line_re = re.compile(
    r"^([bcdlps\-][rwxstST\-]{9})\s+\S+\s+(\d+)\s+\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}\s+(.+)$"
)

files = []
dir_sizes = defaultdict(int)
buckets = defaultdict(int)
webkit_hits = []
bloat_hits = []
total_uncompressed = 0

with open(listing_path, "r", encoding="utf-8", errors="replace") as fh:
    for raw_line in fh:
        line = raw_line.rstrip("\n")
        m = line_re.match(line)
        if not m:
            continue
        perms, size_s, path = m.groups()
        if perms[0] != "-":
            continue
        # Strip optional symlink suffix or leading squashfs-root/
        if path.startswith("squashfs-root/"):
            rel = path[len("squashfs-root/"):]
        elif path == "squashfs-root":
            continue
        else:
            rel = path.lstrip("/")
        size = int(size_s)
        files.append((size, rel))
        total_uncompressed += size

        if re.search(r"(libwebkit2gtk|libjavascriptcoregtk)[^/]*\.so(\.|$)", rel, re.IGNORECASE):
            webkit_hits.append((size, rel))
        if re.search(r"(libLLVM|libgallium|libavcodec|libx265)[^/]*\.so(\.|$)", rel, re.IGNORECASE):
            bloat_hits.append((size, rel))

        parts = rel.split("/")
        for depth in range(1, min(4, len(parts))):
            key = "/".join(parts[:depth])
            dir_sizes[key] += size

        if rel == "opt/xensonar/electron":
            buckets["opt/xensonar/electron"] += size
        elif rel == "opt/xensonar/resources/engine/XenSonar-Engine":
            buckets["XenSonar-Engine"] += size
        elif rel.startswith("opt/xensonar/locales/"):
            buckets["opt/xensonar/locales"] += size
        elif rel.startswith("opt/xensonar/"):
            buckets["opt/xensonar (other)"] += size
        elif rel.startswith("usr/lib/"):
            buckets["usr/lib"] += size
        elif rel.startswith("usr/share/"):
            buckets["usr/share"] += size
        else:
            buckets["other"] += size

def mib(n):
    return n / (1024 * 1024)

comp_mib = mib(compressed_bytes)
uncomp_mib = mib(total_uncompressed)
opt_total = (
    buckets["opt/xensonar/electron"]
    + buckets["XenSonar-Engine"]
    + buckets["opt/xensonar/locales"]
    + buckets["opt/xensonar (other)"]
)

print(f"=== XenSonar Snap Size Audit: {label} ===")
print(f"Compressed .snap : {compressed_bytes:,} bytes ({comp_mib:.2f} MiB)")
print(f"Uncompressed     : {total_uncompressed:,} bytes ({uncomp_mib:.2f} MiB)")
print(f"Thresholds       : warn={warn_mib:.1f} MiB, max={max_mib:.1f} MiB")
print("")
print("Component breakdown (uncompressed):")
for name in [
    "opt/xensonar/electron",
    "XenSonar-Engine",
    "opt/xensonar/locales",
    "opt/xensonar (other)",
    "usr/lib",
    "usr/share",
    "other",
]:
    val = buckets[name]
    pct = (val / total_uncompressed * 100.0) if total_uncompressed else 0.0
    print(f"  {name:<26} {mib(val):8.2f} MiB  ({pct:5.1f}%)")
print(f"  {'opt/xensonar (total)':<26} {mib(opt_total):8.2f} MiB")

print("")
print("Top 20 directories (depth <= 3, uncompressed):")
for d, sz in sorted(dir_sizes.items(), key=lambda kv: kv[1], reverse=True)[:20]:
    print(f"  {mib(sz):8.2f} MiB  {d}")

print("")
print("Top 25 largest files (uncompressed):")
for sz, rel in sorted(files, key=lambda kv: kv[0], reverse=True)[:25]:
    print(f"  {mib(sz):8.2f} MiB  {rel}")

errors = []
warnings = []
if webkit_hits:
    preview = ", ".join(rel for _, rel in sorted(webkit_hits, reverse=True)[:5])
    errors.append(
        f"Forbidden WebKit2GTK/JavaScriptCore library bundled inside Snap ({len(webkit_hits)} file(s)): {preview}"
    )
if bloat_hits:
    preview = ", ".join(rel for _, rel in sorted(bloat_hits, reverse=True)[:5])
    errors.append(
        f"Unexpected Mesa-LLVM/FFmpeg bloat bundled inside Snap ({len(bloat_hits)} file(s)): {preview}"
    )
if comp_mib > max_mib:
    errors.append(
        f"Compressed Snap size {comp_mib:.2f} MiB exceeds hard limit {max_mib:.1f} MiB."
    )
elif comp_mib > warn_mib:
    warnings.append(
        f"Compressed Snap size {comp_mib:.2f} MiB exceeds warning threshold {warn_mib:.1f} MiB."
    )

print("")
for w in warnings:
    print(f"::warning::{w}")
for e in errors:
    print(f"::error::{e}")

summary_path = os.environ.get("GITHUB_STEP_SUMMARY")
if summary_path:
    lines = [
        "### XenSonar Snap Size Audit",
        "",
        f"- **Package:** `{label}`",
        f"- **Compressed `.snap`:** **{comp_mib:.2f} MiB** ({compressed_bytes:,} bytes)",
        f"- **Uncompressed payload:** {uncomp_mib:.2f} MiB ({total_uncompressed:,} bytes)",
        f"- **WebKit2GTK check:** {'FAIL (' + str(len(webkit_hits)) + ' hits)' if webkit_hits else 'PASS (0 files)'}",
        f"- **Mesa-LLVM/FFmpeg check:** {'FAIL (' + str(len(bloat_hits)) + ' hits)' if bloat_hits else 'PASS (0 files)'}",
        f"- **Size gate:** {'FAIL' if comp_mib > max_mib else ('WARN' if comp_mib > warn_mib else 'PASS')} (warn {warn_mib:.0f} MiB / max {max_mib:.0f} MiB)",
        "",
        "| Component | Uncompressed MiB | Share |",
        "| --- | ---: | ---: |",
    ]
    for name in [
        "opt/xensonar/electron",
        "XenSonar-Engine",
        "opt/xensonar/locales",
        "opt/xensonar (other)",
        "usr/lib",
        "usr/share",
        "other",
    ]:
        val = buckets[name]
        pct = (val / total_uncompressed * 100.0) if total_uncompressed else 0.0
        lines.append(f"| `{name}` | {mib(val):.2f} | {pct:.1f}% |")
    lines.append("")
    with open(summary_path, "a", encoding="utf-8") as sf:
        sf.write("\n".join(lines) + "\n")

if errors:
    sys.exit(1)
PY
