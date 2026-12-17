#!/usr/bin/env python3
"""Build a matched native A/B with optional independently disabled caches.
Run from any directory; base and candidate are repository checkouts.
"""
import argparse, csv, hashlib, subprocess
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("--base",type=Path,required=True)
p.add_argument("--candidate",type=Path,required=True)
p.add_argument("--out",type=Path,required=True)
p.add_argument("--case",action="append",help="fixture:workers; repeat for multiple cases")
p.add_argument("--reps",type=int,default=3)
p.add_argument("--split",action="store_true",help="also test phase-only, envelope-only, and both disabled")
args=p.parse_args()
out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
here=Path(__file__).resolve().parent
variants={"base":(args.base,[]),"both":(args.candidate,[])}
if args.split:
    variants.update(phase=(args.candidate,["-DXG_MORPH_FORCE_UNCACHED_ENVELOPE"]),
                    envelope=(args.candidate,["-DXG_MORPH_FORCE_UNCACHED_PHASE"]),
                    forced=(args.candidate,["-DXG_MORPH_FORCE_UNCACHED_PHASE","-DXG_MORPH_FORCE_UNCACHED_ENVELOPE"]))
for name,(root,flags) in variants.items():
    graph=root.resolve()/"native/graph"
    subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread",*flags,
                    "-I"+str(graph),str(here/"bench.cpp"),str(graph/"xg_morph.cpp"),"-o",str(out/name)],check=True)
cases=args.case or ["dx:1","dx:4","vertical:1","vertical:4","diagonal:1","diagonal:4","layers:1","layers:4",
                    "integer:1","sparse:1","neutral:1","gain:1","long:4","mono:1","rate44:4","rate96:4","short:1","silence:1","stereo:4"]
with (out/"timings.csv").open("w") as tf,(out/"parity.csv").open("w") as pf:
    tw=csv.writer(tf);pw=csv.writer(pf)
    tw.writerow(["variant","case","workers","rep","wall_ms"])
    pw.writerow(["case","workers","variant","base_sha256","variant_sha256","exact"])
    for case in cases:
        kind,workers=case.split(":")
        hashes={}
        for name in variants:
            path=out/f"{kind}_{workers}_{name}.bin"
            result=subprocess.check_output([out/name,kind,workers,str(args.reps),path],text=True)
            for line in result.splitlines():tw.writerow([name,*line.split(",")])
            hashes[name]=hashlib.sha256(path.read_bytes()).hexdigest()
        for name,digest in hashes.items():
            if name=="base":continue
            same=digest==hashes["base"]
            pw.writerow([kind,workers,name,hashes["base"],digest,same]);pf.flush();tf.flush()
            if not same:raise RuntimeError(f"PCM/metadata mismatch: {kind}:{workers} {name}; outputs retained")
