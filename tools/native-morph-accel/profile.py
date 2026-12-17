#!/usr/bin/env python3
"""Count math calls and virtual-frame compactions on temporary sources.
The instrumented runtime is NOT a valid performance measurement.
One warmup + one measured call per fixture, one worker.
"""
import argparse, csv, pathlib, shutil, subprocess
p=argparse.ArgumentParser();p.add_argument("--base",type=pathlib.Path,required=True);p.add_argument("--candidate",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True)
args=p.parse_args();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
here=pathlib.Path(__file__).resolve().parent
prefix=r'''
#include <atomic>
#include <iostream>
namespace morph_profile {
std::atomic<unsigned long long> calls[6]{};
struct Report { ~Report(){const char* n[]={"atan2","sqrt","exp","hypot","log","compaction"};for(int i=0;i<6;++i)std::cerr<<"COUNT,"<<n[i]<<","<<calls[i].load()<<"\n";}} report;
double atan2(double a,double b){calls[0].fetch_add(1,std::memory_order_relaxed);return std::atan2(a,b);}
double sqrt(double a){calls[1].fetch_add(1,std::memory_order_relaxed);return std::sqrt(a);}
double exp(double a){calls[2].fetch_add(1,std::memory_order_relaxed);return std::exp(a);}
double hypot(double a,double b){calls[3].fetch_add(1,std::memory_order_relaxed);return std::hypot(a,b);}
double log(double a){calls[4].fetch_add(1,std::memory_order_relaxed);return std::log(a);}
}
'''
with (out/"math_counts.csv").open("w") as f:
    w=csv.writer(f);w.writerow(["variant","case","operation","calls_warmup_plus_measurement"])
    for variant,root in [("base",args.base),("candidate",args.candidate)]:
        graph=root.resolve()/"native/graph"
        source=(graph/"xg_morph.cpp").read_text()
        start=source.index("namespace xg")
        for name in ["atan2","sqrt","exp","hypot","log"]:
            source=source.replace("std::"+name+" (","morph_profile::"+name+" (")
        marker="if (VMAX > 0 && vUsed > VMAX - 2 * VBUD - 2)\n        {"
        assert source.count(marker)==1
        source=source.replace(marker,marker+"\n            morph_profile::calls[5].fetch_add(1,std::memory_order_relaxed);")
        temp=out/f"{variant}.cpp";temp.write_text(source[:start]+prefix+source[start:])
        binary=out/variant
        subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-I"+str(graph),str(here/"bench.cpp"),str(temp),"-o",str(binary)],check=True)
        for case in ["dx","vertical","diagonal","layers","long"]:
            r=subprocess.run([binary,case,"1","1",out/f"{variant}_{case}.bin"],capture_output=True,text=True,check=True)
            for line in r.stderr.splitlines():
                if line.startswith("COUNT,"):w.writerow([variant,case,*line.split(",")[1:]])
            f.flush()
