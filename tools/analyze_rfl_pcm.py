#!/usr/bin/env python3
"""Compare equal-rate single-context native graph PCM with actual host callback PCM."""
import array, csv, json, math, pathlib, sys

def meta(s): return dict(x.split("=") for x in s.strip().removeprefix("# ").split())
def read_pcm(p,frames):
    data=array.array("f")
    with p.open("rb") as f: data.fromfile(f,frames*2)
    if p.stat().st_size!=frames*8: raise ValueError(f"{p}: size mismatch")
    if sys.byteorder!="little": data.byteswap()
    return data

def q(v,p):
    if not v:return None
    v=sorted(v)
    return round(v[min(len(v)-1,round((len(v)-1)*p))],5)

def analyze(root):
    root=pathlib.Path(root)
    results=[]
    for trial in sorted(root.glob("*-native-*")):
        report=json.loads((trial/"report.json").read_text())
        with (trial/"host-callbacks.csv").open() as f:
            m=meta(f.readline()); rows=list(csv.DictReader(f))
        if int(m["overflow"]) or int(m["count"])!=len(rows): raise ValueError("incomplete host trace "+str(trial))
        host=read_pcm(trial/"host.f32",int(m["pcmFrames"]))
        graphs={}
        for p in trial.glob("context-*.pcm.txt"):
            info=dict(x.split("=") for x in p.read_text().splitlines())
            if int(info["overflow"]): raise ValueError("graph PCM overflow")
            cid=int(p.name.split("-")[1].split(".")[0])
            graphs[cid]=(info,read_pcm(trial/f"context-{cid}.f32",int(info["frames"])))
        # Require a continuously valid mapping from graph frame zero.
        # Mixed contexts / differing rates / partial quanta break this
        # direct comparison rather than silently realigning the waveforms.
        expected={}; unsupported=set(); per=[]
        for r in rows:
            n=int(r["frames"]); cid=int(r["cid"]); active=int(r["active"])
            before=int(r["engineBefore"]);after=int(r["engineAfter"])
            off=int(r["pcmOffset"])
            if active!=1:
                if active>1: unsupported.update(graphs)
                continue
            if (cid not in graphs or float(r["rate"])!=float(r["contextRate"]) or
                n%128 or after-before!=n or before!=expected.get(cid,0)):
                unsupported.add(cid)
            expected[cid]=after
            if cid in unsupported:continue
            info,pcm=graphs[cid]
            if after>int(info["frames"]):continue # asynchronous prefix dump
            samples=host[off*2:(off+n)*2]; ref=pcm[before*2:after*2]
            # Match documented burst guard exactly for values in normal range.
            error=0; mismatches=0; guarded=0; nonfinite=0
            for x,y in zip(samples,ref):
                if not math.isfinite(x) or not math.isfinite(y): nonfinite+=1; continue
                if abs(y)>1.5: guarded+=1; continue
                e=abs(x-y);error=max(error,e);mismatches+=int(e>1e-6)
            per.append(dict(cid=cid,before=before,after=after,wall=float(r["wallMs"]),elapsed=float(r["elapsedMs"]),cpu=float(r["cpuMs"]),budget=1000*n/float(r["rate"]),samples=n*2,maxError=error,mismatches=mismatches,guarded=guarded,nonfinite=nonfinite))
        comps=[]
        for comp in report.get("compositions",[]):
            cid=comp["phase"]["context"];sr=comp["phase"]["sampleRate"]
            first=min(w["now"] for w in comp["windows"])*sr
            last=max(w["now"] for w in comp["windows"])*sr
            rr=[r for r in per if r["cid"]==cid and first<=r["before"] and r["after"]<=last]
            gaps=[b["wall"]-a["wall"]-a["budget"] for a,b in zip(rr,rr[1:]) if b["before"]==a["after"]]
            comps.append(dict(name=comp["name"],comparedCallbacks=len(rr),comparedSamples=sum(r["samples"] for r in rr),
                              mismatches=sum(r["mismatches"] for r in rr),maxError=max((r["maxError"] for r in rr),default=None),
                              guardedSamples=sum(r["guarded"] for r in rr),nonfinite=sum(r["nonfinite"] for r in rr),
                              callbackP95Ms=q([r["elapsed"] for r in rr],.95),
                              callbackCpuP95Ms=q([r["cpu"] for r in rr if r["cpu"]>=0],.95),
                              callbackOverBudget=sum(r["elapsed"]>r["budget"]*1.05 for r in rr),
                              callbackGapMaxMs=max(gaps,default=None),callbackGapP95AbsMs=q([abs(g) for g in gaps],.95)))
        row=dict(trial=trial.name,stressMs=report.get("stressMs"),unsupportedContexts=sorted(unsupported),compositions=comps)
        results.append(row);print(json.dumps(row),flush=True)
    (root/"pcm-comparison.json").write_text(json.dumps(results,indent=2))
    # A missing/unsupported capture cannot count as a successful comparison.
    return 0 if len(results)==4 and all(len(r["compositions"])==3 and all(c["comparedCallbacks"]>0 for c in r["compositions"]) for r in results) else 1

if __name__=="__main__":sys.exit(analyze(sys.argv[1]))
