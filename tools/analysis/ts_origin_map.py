#!/usr/bin/env python3
"""Map current source files (source-manifest.json order) to their TypeScript origin
(primary reference: r20-p2/ on branch reference/ts-400.2) via string-literal anchors that survive compilation.
Entries of the existing map that are no longer found are kept, marked "earlier": true.
Usage: python3 tools/analysis/ts_origin_map.py <path-to-reference-checkout>/r20-p2  -> docs/TS_ORIGIN_MAP.json"""
import json,re,sys,bisect,collections
from pathlib import Path
R=Path(__file__).resolve().parents[2];TS=Path(sys.argv[1])
man=json.loads((R/'source-manifest.json').read_text('utf-8'))
files=[f for s in man['sources'] for f in s['files'] if f.endswith('.js')]
starts=[];buf=[];pos=0
for f in files:
    t=(R/f).read_text('utf-8');starts.append(pos);buf.append(t);pos+=len(t)
text=''.join(buf)
lit=re.compile(r'''(["'])((?:(?!\1)[^\\\n]|\\.){16,200})\1''')
cur2ts=collections.defaultdict(collections.Counter);ts_total=collections.Counter()
for p in sorted(TS.joinpath('src').rglob('*')):
    if p.suffix not in('.ts','.tsx') or '.test.' in p.name or p.name.endswith('.d.ts') or '/external/' in str(p):continue
    name=str(p.relative_to(TS))
    for m in lit.finditer(p.read_text('utf-8',errors='replace')):
        l=m.group(2)
        if '${' in l:continue
        i=text.find(l)
        if i<0 or text.find(l,i+1)>=0:continue
        ts_total[name]+=1;cur2ts[files[bisect.bisect_right(starts,i)-1]][name]+=1
out={f:[{'ts':k,'anchors':v} for k,v in c.most_common() if v>=2][:12] for f,c in cur2ts.items()}
out={k:v for k,v in out.items() if v}
MAP=R/'docs/TS_ORIGIN_MAP.json'
for f,old in (json.loads(MAP.read_text('utf-8'))['files'] if MAP.exists() else {}).items():
    have={e['ts'] for e in out.get(f,[])}
    kept=[{**e,'earlier':True} for e in old if e['ts'] not in have]
    if kept and (R/f).exists():out.setdefault(f,[]).extend(kept)
MAP.write_text(json.dumps({'method':'unique string literals (>=16 chars) from TS found exactly once in current sources; >=2 anchors per pair; "earlier": true = from a previous run (400.2), not found by the current one','ts_ref':'branch reference/ts-400.2, directory r20-p2/','files':out},indent=1,ensure_ascii=False)+'\n','utf-8')
now=[e for v in out.values() for e in v if not e.get('earlier')]
print('current files with TS origin:',len(out),'| pairs now:',len(now),'| kept earlier:',sum(len(v) for v in out.values())-len(now))
