
import json,collections
load=lambda f:json.load(open(f+'.json'))
F=load('F');D=load('diff');C=load('ctrl');r=load('rank');short=lambda p:p.split('/')[-1]
def data(p):
 n,t=r[p];return (t+[['',0,0,0,0,[]]]*2)[:2]
def good(t,u):
 return t[1]>=.4 and t[1]-u[1]>=.17 and t[4]>=10 and t[2]>=8
def rank(p,x):return next((i+1 for i,t in enumerate(r[p][1]) if t[0]==x),0)
