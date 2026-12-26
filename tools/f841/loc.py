import json,collections
from bisect import bisect_right
from show import *
exec(open('rank.py').read().split('docs={}')[0])
needs=defaultdict(list)
for root,p,vs in map(json.loads,open('tokens.jsonl')):
 if p in F and data(p)[0][0]:needs[data(p)[0][0]].append((p,feats(vs)))
out={}
for path,v,l in map(json.loads,open('loc.jsonl')):
 if path not in needs:continue
 ix=defaultdict(list)
 for i in range(len(v)-10):
  g=v[i:i+11]
  if len(set(g))>4:ix[hash(tuple(g))].append(l[i])
 for p,fs in needs[path]:
  a=sorted(ix[k][0] for k in fs if k in ix and len(ix[k])==1)
  if a:
   n,b=max((bisect_right(a,x+24)-i,-x) for i,x in enumerate(a))
   if n>=4:out[p]=[-b,n]
json.dump(out,open('loc.json','w'))
print(len(out))
