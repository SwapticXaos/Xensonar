#!/usr/bin/env python3
"""Compare a parent checkout and XG-FFT-ACCEL-01 checkout. Linux/GCC, offline only."""
import argparse, csv, hashlib, json, os, platform, statistics, subprocess, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
MODULES=("stretch","morph","extract","timbre","spectrogram")
FLAGS=["-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread"]

def call(args,**kw):
    return subprocess.run([str(x) for x in args],check=True,text=True,**kw)
def build(src,work,name,benchmark,compiler,parent=False):
    graph=src/"native/graph"; out=work/name
    args=[compiler,*FLAGS,"-I"+str(graph)]
    if parent:args+=["-DXG_BENCH_PARENT"]
    args+=[HERE/benchmark]
    if benchmark=="e2e_bench.cpp":
        args += [graph/f"xg_{m}.cpp" for m in MODULES]
    call([*args,"-o",out]);return out
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--base",type=Path,required=True)
    p.add_argument("--candidate",type=Path,required=True)
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--compiler",default="g++")
    a=p.parse_args(); base=a.base.resolve();candidate=a.candidate.resolve();out=a.out.resolve()
    out.mkdir(parents=True,exist_ok=False)
    (out/"environment.json").write_text(json.dumps({"base":str(base),"candidate":str(candidate),"parent_fft_sha256":hashlib.sha256((base/"native/graph/xg_fft.h").read_bytes()).hexdigest(),"candidate_fft_sha256":hashlib.sha256((candidate/"native/graph/xg_fft.h").read_bytes()).hexdigest(),"platform":platform.platform(),"compiler":call([a.compiler,"--version"],capture_output=True).stdout.splitlines()[0],"flags":FLAGS,"affinity":sorted(os.sched_getaffinity(0))},indent=2))
    with tempfile.TemporaryDirectory(prefix="xg-fft-ab-") as temp:
        w=Path(temp)
        micro={v:build(root,w,"micro_"+v,"fft_ab.cpp",a.compiler,v=="base") for v,root in (("base",base),("candidate",candidate))}
        e2e={v:build(root,w,"e2e_"+v,"e2e_bench.cpp",a.compiler) for v,root in (("base",base),("candidate",candidate))}
        # Pin the independent single-core FFT benchmark; do not pin multithread DSP.
        affinity=min(os.sched_getaffinity(0))
        for r in range(3):
            modes=[("parent","base"),("auto","candidate"),("reference","candidate"),("sse2","candidate")]
            if r%2:modes.reverse()
            for mode,v in modes:
                path=out/f"fft_{mode}_{r}.csv"
                with path.open("w") as f:
                    q=subprocess.run(["taskset","-c",str(affinity),str(micro[v]),mode],stdout=f,text=True)
                if q.returncode==3 and mode=="sse2":
                    path.unlink();continue # architecture without SSE2
                q.check_returncode()
        rows=[];hashes=[]
        for idx,c in enumerate(("stretch","morph","extract","spectrogram","timbre")):
            for slots in (1,4):
                order=("base","candidate") if (idx+(slots==4))%2==0 else ("candidate","base")
                pair={}
                for v in order:
                    path=w/f"{c}_{slots}_{v}.bin"
                    q=call([e2e[v],c,slots,5,path],capture_output=True)
                    for line in csv.reader(q.stdout.splitlines()):
                        rows.append([v,*line])
                    pair[v]=hashlib.sha256(path.read_bytes()).hexdigest()
                    hashes.append([c,slots,v,pair[v]])
                if pair["base"]!=pair["candidate"]:
                    # Preserve failing evidence rather than accepting a faster incorrect result.
                    for v in order:(out/f"{c}_{slots}_{v}.bin").write_bytes((w/f"{c}_{slots}_{v}.bin").read_bytes())
                    raise RuntimeError(f"output difference: {c} / {slots}")
                print(c,slots,"bit-identical",flush=True)
            with (out/"offline_times.csv").open("w",newline="") as f:
                cw=csv.writer(f);cw.writerow(["version","case","workers","rep","wall_ms"]);cw.writerows(rows)
            with (out/"offline_hashes.csv").open("w",newline="") as f:
                cw=csv.writer(f);cw.writerow(["case","workers","version","sha256"]);cw.writerows(hashes)
        assert len(rows)==100 and len(hashes)==20
        print("Completed:",len(rows),"timings;",len(hashes),"hashes")
if __name__=="__main__":main()
