from show import *
A=load('strong')
assert len(set(F)|set(D)|set(C))==1116
for name,group in [('known',D),('development',A),('holdout',set(C)-set(A))]:
 pairs=[(rank(p,C.get(p) or D[p]['f']),good(*data(p))) for p in group]
 print(name,len(group),'top1/2/5',*[sum(0<i<=k for i,g in pairs) for k in (1,2,5)],'filtered hits/accepted',sum(g and i==1 for i,g in pairs),sum(g for i,g in pairs))
print(collections.Counter(t[0].split('.')[-1] if good(t,u) else ('weak' if t[0] else 'empty') for p in F for t,u in [data(p)]))
