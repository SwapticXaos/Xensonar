#!/usr/bin/env python3
"""Native timbre A/B matrix (Linux, GNU C++). Compare independent or combined checkouts."""
import argparse, csv, hashlib, subprocess, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
FLAGS=["-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread"]
CASES=[(s,48000,1,w) for s in ("voice","mixed","low","noise","high","sweep") for w in (1,4)]
CASES += [("stereo",44100,0,1),("stereo",44100,0,4),("voice",96000,1,1),("voice",96000,1,4),("high",8000,0,1)]
FOCUSED=[(s,48000,1,4) for s in ("voice","mixed","low","noise","sweep")]
def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--base",type=Path,required=True)
    ap.add_argument("--variant",action="append",required=True,metavar="NAME=CHECKOUT")
    ap.add_argument("--out",type=Path,required=True)
    ap.add_argument("--compiler",default="g++");ap.add_argument("--reps",type=int,default=3)
    ap.add_argument("--focused",action="store_true")
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=False)
    if a.reps<1:ap.error("reps must be positive")
    sources={"base":a.base}
    for v in a.variant:
        name,src=v.split("=",1)
        if not name.isidentifier() or name in sources:ap.error("invalid or duplicate variant name")
        sources[name]=Path(src)
    with tempfile.TemporaryDirectory(prefix="xg-timbre-ab-") as tmp:
        tmp=Path(tmp);bins={}
        for name,checkout in sources.items():
            graph=checkout.resolve()/"native/graph";bins[name]=tmp/name
            subprocess.run([a.compiler,*FLAGS,"-I"+str(graph),str(HERE/"bench.cpp"),str(graph/"xg_timbre.cpp"),"-o",str(bins[name])],check=True)
        with (a.out/"timings.csv").open("w",newline="") as times, (a.out/"parity.csv").open("w",newline="") as parity:
            tw=csv.writer(times);pw=csv.writer(parity)
            tw.writerow(["variant","signal","sample_rate","hi_res","workers","rep","wall_ms","frame_count","reference_hz"])
            pw.writerow(["variant","signal","sample_rate","hi_res","workers","base_sha256","variant_sha256","same_frame_count_reference_hz","json_byte_equal"])
            for i,case in enumerate(FOCUSED if a.focused else CASES):
                order=list(sources);shift=i%len(order);order=order[shift:]+order[:shift]
                hashes={};meta={};files={}
                for name in order:
                    file=tmp/(name+".json");files[name]=file
                    q=subprocess.run([str(bins[name]),*map(str,case),str(a.reps),str(file)],check=True,text=True,capture_output=True)
                    rows=list(csv.reader(q.stdout.splitlines()))
                    assert len(rows)==a.reps and all(row[6:]==rows[0][6:] for row in rows)
                    meta[name]=rows[0][6:];hashes[name]=hashlib.sha256(file.read_bytes()).hexdigest()
                    tw.writerows([[name,*row] for row in rows]);times.flush()
                for name in sources:
                    if name=="base":continue
                    same=hashes["base"]==hashes[name];same_meta=meta["base"]==meta[name]
                    pw.writerow([name,*case,hashes["base"],hashes[name],same_meta,same]);parity.flush()
                    print(name,case,"PASS" if same and same_meta else "FAIL",flush=True)
                    if not(same and same_meta):
                        for v in files:(a.out/(v+"-difference.json")).write_bytes(files[v].read_bytes())
                        raise SystemExit("output mismatch")
if __name__=="__main__":main()
