#!/usr/bin/env python3
"""Compare complete stretch pipeline and private formant stage on identical native builds."""
import argparse,csv,hashlib,subprocess,tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
FLAGS=["-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread"]
# signal, sample rate, channels, duration, time ratio, pitch ratio, formant on/off, workers
CASES=[
 ("mixed",48000,2,2.4,1.5,1.25,1,1),
 ("mixed",48000,2,2.4,1.5,1.25,1,4),
 ("voice",48000,1,2.4,1.0,1.5,1,4),
 ("impulses",48000,2,2.4,.75,.8,1,4),
 ("noise",48000,2,2.4,2.,.8,1,4),
 ("voice",44100,2,1.8,1.3,1.4,1,4),
 ("voice",96000,1,1.3,1.25,.85,1,4),
 ("mixed",48000,2,2.4,1.5,1.25,0,4),
 ("mixed",48000,2,.07,1.2,1.25,1,4),
 ("silence",8000,1,.65,1.25,1.25,1,4),
 ("mixed",48000,2,4.0,1.5,1.25,1,8),
 ("impulses",48000,2,2.4,1.5,1.25,1,4),
]
STAGES=[(48000,2,3.6,w) for w in (1,2,4,8)]+[(96000,1,3.6,4),(48000,2,.08,4)]
def main():
    p=argparse.ArgumentParser()
    p.add_argument("--base",type=Path,required=True)
    p.add_argument("--variant",action="append",required=True,metavar="NAME=CHECKOUT")
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--compiler",default="g++");p.add_argument("--reps",type=int,default=3);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=False)
    if a.reps<1:p.error("reps must be positive")
    sources={"base":a.base}
    for v in a.variant:
        name,src=v.split("=",1)
        if not name.isidentifier() or name in sources:p.error("invalid or duplicate variant name")
        sources[name]=Path(src)
    with tempfile.TemporaryDirectory(prefix="xg-formant-ab-") as tmp:
        tmp=Path(tmp)
        for mode,fixtures,columns in [
            ("pipeline",CASES,["signal","sample_rate","channels","seconds","time","pitch","formant","workers"]),
            ("stage",STAGES,["sample_rate","channels","seconds","workers"])]:
            bins={}
            for name,src in sources.items():
                graph=src.resolve()/"native/graph";bins[name]=tmp/(name+"_"+mode)
                args=[a.compiler,*FLAGS,"-I"+str(graph),str(HERE/("bench.cpp" if mode=="pipeline" else "stage.cpp"))]
                if mode=="pipeline":args+=[str(graph/"xg_stretch.cpp")]
                subprocess.run([*args,"-o",str(bins[name])],check=True)
            with (a.out/(mode+"_timings.csv")).open("w",newline="") as times, (a.out/(mode+"_parity.csv")).open("w",newline="") as parity:
                tw=csv.writer(times);pw=csv.writer(parity)
                tw.writerow(["variant",*columns,"rep","wall_ms",*(["output_samples","onsets"] if mode=="pipeline" else [])])
                pw.writerow(["variant",*columns,"base_sha256","variant_sha256","byte_equal"])
                for i,case in enumerate(fixtures):
                    order=list(sources);shift=i%len(order);order=order[shift:]+order[:shift]
                    hashes={};files={}
                    for name in order:
                        f=tmp/(name+".bin");files[name]=f
                        q=subprocess.run([str(bins[name]),*map(str,case),str(a.reps),str(f)],check=True,text=True,capture_output=True)
                        rows=list(csv.reader(q.stdout.splitlines()));assert len(rows)==a.reps
                        hashes[name]=hashlib.sha256(f.read_bytes()).hexdigest()
                        tw.writerows([[name,*row] for row in rows]);times.flush()
                    for name in sources:
                        if name=="base":continue
                        same=hashes["base"]==hashes[name]
                        pw.writerow([name,*case,hashes["base"],hashes[name],same]);parity.flush()
                        print(mode,name,case,"PASS" if same else "FAIL",flush=True)
                        if not same:
                            for v in files:(a.out/(v+"-difference.bin")).write_bytes(files[v].read_bytes())
                            raise SystemExit("output mismatch")
if __name__=="__main__":main()
