#!/usr/bin/env python3
"""Collect pw/results/*.json (one JSON line per client) into pw-report.json."""
import glob, json, os, re, subprocess, sys, time
here = os.path.dirname(os.path.abspath(__file__))
res = os.path.join(here, 'results')
rows = {}
for f in sorted(glob.glob(os.path.join(res, '*.json'))):
    full, node = re.match(r'(.+?)\.([^.]+)\.json$', os.path.basename(f)).groups()
    scn, rep = full.rsplit('__r', 1)
    txt = open(f).read().strip().splitlines()
    try: v = json.loads(txt[-1]) if txt else None
    except Exception as e: v = {'error': str(e), 'raw': txt[-1][:200] if txt else ''}
    rows.setdefault(scn, {}).setdefault(int(rep), {})[node] = v
ver = subprocess.run(['pipewire', '--version'], capture_output=True, text=True).stdout.strip().splitlines()
json.dump({'generated': int(time.time()), 'pipewire': ver[-1] if ver else '?', 'quantum': int(os.environ.get('QUANTUM', 128)), 'duration_s': int(os.environ.get('DURATION', 6)),
           'burn_us': int(os.environ.get('BURN_US', 8000)), 'reps': max((len(v) for v in rows.values()), default=0), 'scenarios': rows}, open(os.path.join(here, '..', 'pw-report.json'), 'w'), indent=1)
print('wrote pw-report.json with', len(rows), 'scenarios')
