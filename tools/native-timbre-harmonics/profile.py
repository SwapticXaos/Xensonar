#!/usr/bin/env python3
"""Measure stage attribution in a temporary unmodified parent graph; one worker only."""
import argparse, csv, subprocess, tempfile, shutil
from collections import defaultdict
from pathlib import Path
HERE=Path(__file__).resolve().parent
def main():
    p=argparse.ArgumentParser();p.add_argument("--base",type=Path,required=True);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix="xg-timbre-profile-") as tmp:
        tmp=Path(tmp);graph=tmp/"graph";shutil.copytree(a.base.resolve()/"native/graph",graph)
        f=graph/"xg_timbre.cpp";s=f.read_text()
        replacements=[
            ('#include <cmath>','#include <cmath>\n#include <chrono>'),
            ('namespace\n{','''namespace
{
struct StageTimer {
 const char* name; std::chrono::steady_clock::time_point start=std::chrono::steady_clock::now();
 ~StageTimer(){ std::fprintf(stderr,"%s,%.9f\\n",name,std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count()); }
};'''),
            ('plan = FftPlan (n);','{ StageTimer timer{"plan"}; plan = FftPlan (n); }'),
            ('plan.forward (re.data(), im.data());','{ StageTimer timer{"fft"}; plan.forward (re.data(), im.data()); }'),
            ('PitchEst estimateFundamental (const double* samples, int len, double sampleRate, bool hiRes)\n{','PitchEst estimateFundamental (const double* samples, int len, double sampleRate, bool hiRes)\n{\n    StageTimer timer{"pitch"};'),
            ('std::vector<double> corr ((size_t) (hi + 2), 0.0);','std::vector<double> corr ((size_t) (hi + 2), 0.0);\n    { StageTimer timer{"correlation"};'),
            ('    std::vector<int> peaks;','    }\n    std::vector<int> peaks;'),
            ('            if (f0 > 0.0)\n            {','            { StageTimer timer{"harmonics"};\n            if (f0 > 0.0)\n            {'),
            ('            for (int i = 0; i < windowSize; ++i)\n                windowedRes','            }\n            for (int i = 0; i < windowSize; ++i)\n                windowedRes'),
            ('    // Serialize compact JSON','    StageTimer timer{"serialization"};\n    // Serialize compact JSON')
        ]
        for old,new in replacements:
            if old not in s:raise SystemExit("Use the pinned unmodified parent.")
            s=s.replace(old,new,1)
        f.write_text(s)
        exe=tmp/"profile"
        subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-I"+str(graph),str(HERE/"bench.cpp"),str(f),"-o",str(exe)],check=True)
        with a.out.open("w",newline="") as out:
            w=csv.writer(out);w.writerow(["signal","wall_ms_measured_run","stage","mean_ms_including_warmup","mean_calls_including_warmup"])
            for signal in ("voice","mixed","noise","low"):
                q=subprocess.run([str(exe),signal,"48000","1","1","1",str(tmp/"out.json")],check=True,text=True,capture_output=True)
                sums=defaultdict(float);counts=defaultdict(int)
                for stage,ms in csv.reader(q.stderr.splitlines()):sums[stage]+=float(ms);counts[stage]+=1
                wall=list(csv.reader(q.stdout.splitlines()))[0][5]
                for stage in sorted(sums):w.writerow([signal,wall,stage,sums[stage]/2,counts[stage]/2])
if __name__=="__main__":main()
