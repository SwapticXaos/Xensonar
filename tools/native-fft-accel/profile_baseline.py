#!/usr/bin/env python3
"""Instrument a temporary copy of the exact parent FftPlan for a one-worker attribution run."""
import argparse, pathlib, shutil, tempfile, subprocess
P=pathlib.Path
HERE=P(__file__).resolve().parent
def main():
    a=argparse.ArgumentParser();a.add_argument("--base",type=P,required=True);a.add_argument("--out",type=P,required=True);q=a.parse_args()
    base=q.base.resolve()/"native/graph"
    with tempfile.TemporaryDirectory(prefix="xg-fft-profile-") as tmp:
        graph=P(tmp)/"graph";shutil.copytree(base,graph)
        f=graph/"xg_fft.h";s=f.read_text()
        # The profiling copy only: count plan construction and transforms with clocks.
        old_ctor="explicit FftPlan (int size) : n (size)\n    {"
        old_forward="void forward (double* re, double* im) const noexcept\n    {"
        if old_ctor not in s or old_forward not in s:raise SystemExit("Expected unmodified baseline FFT header; use pinned parent.")
        s=s.replace("#include <cmath>","#include <cmath>\n#include <atomic>\n#include <chrono>")
        s=s.replace("namespace xg\n{",'''namespace xg
{
inline std::atomic<long long> fftProfileCalls{0},fftProfileNs{0},fftProfilePlanCalls{0},fftProfilePlanNs{0};
struct FftProfileScope {
 std::atomic<long long>& calls;std::atomic<long long>& ns;
 std::chrono::steady_clock::time_point start=std::chrono::steady_clock::now();
 ~FftProfileScope(){calls.fetch_add(1,std::memory_order_relaxed);ns.fetch_add(std::chrono::duration_cast<std::chrono::nanoseconds>(std::chrono::steady_clock::now()-start).count(),std::memory_order_relaxed);}
};
''')
        s=s.replace(old_ctor,old_ctor+"\n        FftProfileScope scope{fftProfilePlanCalls,fftProfilePlanNs};")
        s=s.replace(old_forward,old_forward+"\n        FftProfileScope scope{fftProfileCalls,fftProfileNs};")
        f.write_text(s)
        exe=P(tmp)/"profile"
        subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-DXG_BENCH_PROFILE","-I"+str(graph),str(HERE/"e2e_bench.cpp"),*[str(graph/("xg_"+m+".cpp")) for m in ("stretch","morph","extract","timbre","spectrogram")],"-o",str(exe)],check=True)
        with q.out.open("w") as out:
            out.write("case,workers,rep,wall_ms,fft_calls,fft_ms,plan_calls,plan_ms\n");out.flush()
            for c in ("stretch","morph","extract","spectrogram","timbre"):
                subprocess.run([str(exe),c,"1","3",str(P(tmp)/"out.bin")],stdout=out,check=True)
if __name__=="__main__":main()
