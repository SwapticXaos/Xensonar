import json,math,collections,sys
from collections import Counter,defaultdict
def feats(variants):
 a=set()
 for v in variants:
  seq=[i for i in v if i.startswith('@') or i[0].isdigit() and i not in ('0','1','2')]
  a.update(seq)
  a.update('|'.join(x) for x in zip(seq,seq[1:]))
  for i in range(len(v)-10):
   g=v[i:i+11]
   if len(set(g))>4:a.add(hash(tuple(g)))
 return a
docs={};inv=defaultdict(list);result={}
for line in open('tokens.jsonl'):
 root,p,vs=json.loads(line);fs=feats(vs)
 if root=='now':
  docs[p]=len(fs)
  for k in fs:inv[k].append(p)
 else:
  weights=Counter();by=defaultdict(list);total=0
  for k in fs:
   freq=len(inv.get(k,[]));w=(math.log((len(docs)+1)/(freq+1))**1.5)*(2.5 if isinstance(k,str) else 1)
   total+=w
   if freq>80:continue
   for x in inv.get(k,[]):
    weights[x]+=w;by[x].append(k)
  order=sorted(weights,key=lambda x:(-weights[x],x));top=[]
  for x in order[:5]:
   sy=sorted([k for k in by[x] if isinstance(k,str)],key=lambda k:(len(inv[k]),k))
   top.append([x,round(weights[x]/max(total,1),5),len(by[x])-len(sy),len(sy),len([k for k in by[x] if len(inv[k])==1]),sy[:6]])
  result[p]=[len(fs),top]
json.dump(result,open('rank.json','w'))
print(len(docs),len(inv),len(result))
