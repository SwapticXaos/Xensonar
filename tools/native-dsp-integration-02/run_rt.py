#!/usr/bin/env python3
"""Native headless paired load benchmark. Linux, compiler g++, taskset.
Creates raw per-callback and job traces outside the repository.
"""
import argparse, csv, subprocess, pathlib
p=argparse.ArgumentParser()
p.add_argument("--base",type=pathlib.Path,required=True)
p.add_argument("--candidate",type=pathlib.Path,required=True)
p.add_argument("--out",type=pathlib.Path,required=True)
p.add_argument("--cpus",default="0-3",help="choose four CPUs in current affinity")
p.add_argument("--seconds",type=int,default=4)
p.add_argument("--rounds",type=int,default=3)
p.add_argument("--base-bin",type=pathlib.Path,help="optional previously built exact binary")
p.add_argument("--candidate-bin",type=pathlib.Path)
args=p.parse_args()
out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
here=pathlib.Path(__file__).resolve().parent
src="xg_param xg_graph xg_sources xg_filters xg_buffer xg_dynamics xg_engine xg_worklet xg_native_worklets xg_native_myzel xg_native_psylab xg_native_capture xg_stretch xg_morph xg_extract xg_timbre xg_spectrogram".split()
bins={}
for name,root,binary in (("base",args.base,args.base_bin),("candidate",args.candidate,args.candidate_bin)):
    if binary:bins[name]=binary.resolve();continue
    graph=root.resolve()/"native/graph"; binary=out/(name+"-rt")
    subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-DXG_HAVE_JSC=0","-I"+str(graph),str(here/"rt_contended.cpp"),*[str(graph/(f+".cpp")) for f in src],"-o",str(binary)],check=True)
    bins[name]=binary
header="round variant workers callbacks render_p50_us render_p95_us render_p99_us render_max_us wake_late_p99_us finish_p99_us missed_deadline compute_overrun process_cpu_ms completed_jobs peak pcm_fnv64 pool_peak".split()
hashes=set()
with (out/"rt_summary.csv").open("w") as f,(out/"rt_jobs.csv").open("w") as jf,(out/"rt_deadline_misses.csv").open("w") as df:
    w=csv.writer(f);w.writerow(header)
    jw=csv.writer(jf);jw.writerow("round variant workers operation start_ms end_ms wall_ms finished_in_window".split())
    dw=csv.writer(df);dw.writerow("round variant workers index late_us render_us finish_from_planned_us".split())
    for i in range(args.rounds):
        for slots in (0,1,4):
            for name in (("base","candidate") if i%2==0 else ("candidate","base")):
                prefix=out/f"rt-{i}-{name}-{slots}"
                line=subprocess.check_output(["taskset","-c",args.cpus,bins[name],str(slots),str(args.seconds),prefix],text=True).strip()
                row=[i,name,*line.split(",")];assert len(row)==len(header)
                hashes.add(row[-2]);w.writerow(row);f.flush();print(*row,flush=True)
                with pathlib.Path(str(prefix)+"_jobs.csv").open() as j:
                    for r in list(csv.reader(j))[1:]:jw.writerow([i,name,slots,*r])
                with pathlib.Path(str(prefix)+"_callbacks.csv").open() as c:
                    for r in list(csv.reader(c))[1:]:
                        if float(r[-1])>1e6*128/48000:dw.writerow([i,name,slots,*r])
    assert len(hashes)==1,hashes
