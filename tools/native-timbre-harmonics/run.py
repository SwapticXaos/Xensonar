#!/usr/bin/env python3
"""Compare exact native timbre output and elapsed time on two checkouts (Linux, GCC)."""
import argparse, csv, hashlib, subprocess, tempfile
from pathlib import Path

HERE=Path(__file__).resolve().parent
FLAGS=["-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread"]
# Signal, sample rate, hiRes, worker slots; every scenario has a warmup.
CASES=[(s,48000,1,w) for s in ("voice","mixed","low","noise","high") for w in (1,4)]
CASES += [("stereo",44100,0,1),("stereo",44100,0,4),("voice",96000,1,1),("voice",96000,1,4),("high",8000,0,1)]
def main():
    ap=argparse.ArgumentParser()
    for flag in ("base","candidate","out"):ap.add_argument("--"+flag,type=Path,required=True)
    ap.add_argument("--compiler",default="g++");ap.add_argument("--reps",type=int,default=3)
    a=ap.parse_args();a.out.mkdir(parents=True,exist_ok=False)
    with tempfile.TemporaryDirectory(prefix="xg-timbre-ab-") as tmp:
        tmp=Path(tmp); bins={}
        for name,checkout in [("base",a.base),("candidate",a.candidate)]:
            graph=checkout.resolve()/"native/graph";bins[name]=tmp/name
            subprocess.run([a.compiler,*FLAGS,"-I"+str(graph),str(HERE/"bench.cpp"),str(graph/"xg_timbre.cpp"),"-o",str(bins[name])],check=True)
        with (a.out/"timings.csv").open("w",newline="") as times, (a.out/"parity.csv").open("w",newline="") as parity:
            tw=csv.writer(times);pw=csv.writer(parity)
            tw.writerow(["variant","signal","sample_rate","hi_res","workers","rep","wall_ms","frame_count","reference_hz"])
            pw.writerow(["signal","sample_rate","hi_res","workers","base_sha256","candidate_sha256","same_frame_count_reference_hz","json_byte_equal"])
            for i,case in enumerate(CASES):
                order=("base","candidate") if i%2==0 else ("candidate","base")
                hashes={};meta={};files={}
                for name in order:
                    file=tmp/(name+".json");files[name]=file
                    q=subprocess.run([str(bins[name]),*map(str,case),str(a.reps),str(file)],check=True,text=True,capture_output=True)
                    rows=list(csv.reader(q.stdout.splitlines()))
                    assert len(rows)==a.reps and all(row[6:]==rows[0][6:] for row in rows)
                    meta[name]=rows[0][6:];hashes[name]=hashlib.sha256(file.read_bytes()).hexdigest()
                    tw.writerows([[name,*row] for row in rows]);times.flush()
                same=hashes["base"]==hashes["candidate"]; same_meta=meta["base"]==meta["candidate"]
                pw.writerow([*case,hashes["base"],hashes["candidate"],same_meta,same]);parity.flush()
                print(case,"PASS" if same and same_meta else "FAIL",flush=True)
                if not(same and same_meta):
                    for name in files:(a.out/(name+"-difference.json")).write_bytes(files[name].read_bytes())
                    raise SystemExit("output mismatch")
if __name__=="__main__":main()
