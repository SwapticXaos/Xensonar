#!/usr/bin/env python3
"""Matched external Stretch/Pitch reference trial (same original six fixtures).
External headers/libraries are supplied by the tester, not bundled.
"""
import argparse,csv,hashlib,json,os,platform,statistics,subprocess
from pathlib import Path
import numpy as np
from fixtures_metrics import fixtures,analyze,verify_metrics,SR,DURATION,sha
p=argparse.ArgumentParser()
p.add_argument("--base",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True)
p.add_argument("--signalsmith",type=Path,required=True,help="pinned Signalsmith 1.3.2 and Linear 0.6.6 header directory")
p.add_argument("--out",type=Path,required=True);p.add_argument("--reps",type=int,default=3)
args=p.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
here=Path(__file__).resolve().parent
s=args.signalsmith.resolve()
pinned=json.loads((here/"signalsmith_sha256.json").read_text())
actual={name:sha(s/name) for name in pinned}
assert actual==pinned, "Signalsmith header mismatch"
verify_metrics()
bins={}; sources={}
for name,root in [("base",args.base),("candidate",args.candidate)]:
    g=root.resolve()/"native/graph";sources[name]={n:sha(g/n) for n in ["xg_fft.h","xg_offline_pool.h","xg_stretch.cpp","xg_stretch.h"]}
    binary=out/name
    subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-DXEN_BENCH_SIGNALSMITH","-I"+str(s),"-I"+str(g),str(here/"stretch_bench.cpp"),str(g/"xg_stretch.cpp"),"-l:librubberband.so.2","-o",str(binary)],check=True)
    bins[name]=binary
lib=Path("/lib/x86_64-linux-gnu/librubberband.so.2")
env={"source_sha256":sources,"signalsmith_sha256":actual,"rubberband_sha256":sha(lib) if lib.exists() else None,
     "rubberband_resolved":str(lib.resolve()),"platform":platform.platform(),"logical_affinity":list(os.sched_getaffinity(0)),
     "compiler":subprocess.check_output(["g++","--version"],text=True).splitlines()[0],"reps":args.reps,"sample_rate":SR,"fixture_duration_s":DURATION}
(out/"environment.json").write_text(json.dumps(env,indent=2))
variants=[("xg_main_1","base","xg1"),("xg_seven_1","candidate","xg1"),("xg_main_4","base","xg4"),("xg_seven_4","candidate","xg4"),("rb2","base","rb2"),("rb3","base","rb3"),("ss","base","ss")]
rows=[];meta_rows=[]
with (out/"timings.csv").open("w") as f:
    w=csv.writer(f);w.writerow(["case","engine","rep","wall_ms","cpu_ms","frames"])
    for i,(case,x,time,pitch,formant,meta) in enumerate(fixtures()):
        inp=out/(case+"_input.raw");x.tofile(inp)
        meta_rows.append(dict(case=case,input_sha256=sha(inp),time=time,pitch=pitch,formant=formant,channels=x.shape[0],metadata=meta))
        order=variants if i%2==0 else list(reversed(variants))
        for label,variant,engine in order:
            dest=out/(case+"_"+label+".raw")
            proc=subprocess.run([str(bins[variant]),engine,str(inp),str(dest),str(SR),str(x.shape[0]),str(x.shape[1]),str(time),str(pitch),str(int(formant)),str(args.reps)],capture_output=True,text=True,check=True,timeout=240)
            raw=[(int(k),float(t),float(c),int(n)) for k,t,c,n in csv.reader(proc.stdout.splitlines())]
            for r in raw:w.writerow([case,label,*r]);f.flush()
            measured=[r for r in raw if r[0]>=0];assert len(measured)==args.reps
            y=np.fromfile(dest,dtype="<f4").reshape((x.shape[0],-1))
            assert y.shape[1]==raw[-1][3]
            v={"case":case,"engine":label,"median_wall_ms":statistics.median(r[1] for r in measured),
               "median_cpu_ms":statistics.median(r[2] for r in measured),"min_wall_ms":min(r[1] for r in measured),"max_wall_ms":max(r[1] for r in measured),"output_sha256":sha(dest)}
            v.update(analyze(x,y,time,meta));assert v["finite"]
            rows.append(v);(out/"results.json").write_text(json.dumps(rows,indent=2,allow_nan=False))
            print(case,label,round(v["median_wall_ms"],2),v["length_error_samples"],flush=True)
(out/"fixtures.json").write_text(json.dumps(meta_rows,indent=2))
fields=list(dict.fromkeys(k for r in rows for k in r))
with (out/"results.csv").open("w") as f:
    w=csv.DictWriter(f,fieldnames=fields);w.writeheader();w.writerows(rows)
for case in {r["case"] for r in rows}:
    hashes={r["output_sha256"] for r in rows if r["case"]==case and r["engine"].startswith("xg_")}
    assert len(hashes)==1,(case,hashes)
assert len(rows)==len(fixtures())*len(variants)
print("All XenSonar main/seven, 1/4-worker PCM hashes match.")
