#!/usr/bin/env python3
"""Thin compatibility wrapper around tools/build.cjs (single source of truth).

Supports the same flags:
  python3 tools/build.py          write index.html (delivery: without diagnostic layers)
  python3 tools/build.py --check  fail if index.html differs from a fresh build
  python3 tools/build.py --diag   write dist/XenSonar_DIAG.html (includes "diag" sections)
  python3 tools/build.py --probe  write dist/XenSonar_PROBE.html (tests/probe/probe.json)
  python3 tools/build.py --plain  skip compaction; output goes to dist/..._PLAIN.html
"""
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
res = subprocess.run(["node", str(root / "tools" / "build.cjs"), *sys.argv[1:]])
sys.exit(res.returncode)
