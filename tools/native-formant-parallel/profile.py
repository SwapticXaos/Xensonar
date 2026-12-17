#!/usr/bin/env python3
"""Profile the pinned serial formant implementation in temporary source copies."""
import argparse,csv,subprocess,tempfile
from collections import defaultdict
from pathlib import Path
HERE=Path(__file__).resolve().parent
def instrument(s):
    s=s.replace('#include <cmath>','#include <cmath>\n#include <chrono>\n#include <cstdio>')
    s=s.replace('namespace\n{',"""namespace
{
struct StageTimer {
 const char* name; std::chrono::steady_clock::time_point start=std::chrono::steady_clock::now();
 ~StageTimer(){ std::fprintf(stderr,"%s,%.9f\\n",name,std::chrono::duration<double,std::milli>(std::chrono::steady_clock::now()-start).count()); }
};""",1)
    head=s.index('std::vector<std::vector<float>> preserveFormants')
    tail=s.index('} // namespace',head)
    f=s[head:tail]
    f=f.replace('    const int C =','    StageTimer total{"formants"};\n    const int C =',1)
    f=f.replace('        plan.run (re.data(), im.data());','        { StageTimer timer{"formant_fft"}; plan.run (re.data(), im.data()); }')
    f=f.replace('            envOf (magO, envO);\n            envOf (magS, envS);','            { StageTimer timer{"formant_envelopes"}; envOf (magO, envO); envOf (magS, envS); }')
    f=f.replace('            double eAfter','            StageTimer timer{"formant_gain"};\n            double eAfter')
    s=s[:head]+f+s[tail:]
    s=s.replace('        res.onsets = detectOnsets (xs, sampleRate, opts.sensitivity, shouldCancel);','        { StageTimer timer{"onsets"}; res.onsets = detectOnsets (xs, sampleRate, opts.sensitivity, shouldCancel); }')
    s=s.replace('    auto rest = xs;','    { StageTimer timer{"split"};\n    auto rest = xs;',1).replace('    // P14a: Parallel stretching','    }\n\n    // P14a: Parallel stretching',1)
    s=s.replace('    OfflinePool::global().parallelFor (\n        4,','    { StageTimer timer{"phase_vocoder"};\n    OfflinePool::global().parallelFor (\n        4,',1).replace('        shouldCancel);\n\n    // Deterministic band summation','        shouldCancel);\n    }\n\n    // Deterministic band summation',1)
    s=s.replace('        const SincTable stab = prepareSincTable (step);','        StageTimer timer{"resample"};\n        const SincTable stab = prepareSincTable (step);')
    return s
def main():
    q=argparse.ArgumentParser()
    q.add_argument("--base",type=Path,required=True)
    q.add_argument("--fft",type=Path,required=True,help="same parent with only accelerated FFT header")
    q.add_argument("--out",type=Path,required=True)
    a=q.parse_args()
    with tempfile.TemporaryDirectory(prefix="xg-formant-profile-") as tmp:
        tmp=Path(tmp)
        with a.out.open("w",newline="") as out:
            w=csv.writer(out);w.writerow(["variant","workers","wall_ms_measured_run","stage","mean_ms_including_warmup","mean_calls_including_warmup"])
            for name,checkout in [("base",a.base),("fft",a.fft)]:
                graph=checkout.resolve()/"native/graph"; f=tmp/(name+".cpp");exe=tmp/name
                if "renderRange" in (graph/"xg_stretch.cpp").read_text():raise SystemExit("use unchanged serial formant source")
                f.write_text(instrument((graph/"xg_stretch.cpp").read_text()))
                subprocess.run(["g++","-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-I"+str(graph),str(HERE/"bench.cpp"),str(f),"-o",str(exe)],check=True)
                for slots in (1,4):
                    cmd=[str(exe),"mixed","48000","2","2.4","1.5","1.25","1",str(slots),"1",str(tmp/"out.bin")]
                    r=subprocess.run(cmd,check=True,text=True,capture_output=True)
                    sums=defaultdict(list)
                    for stage,ms in csv.reader(r.stderr.splitlines()):sums[stage].append(float(ms))
                    wall=list(csv.reader(r.stdout.splitlines()))[0][9]
                    for stage,values in sorted(sums.items()):w.writerow([name,slots,wall,stage,sum(values)/2,len(values)/2])
if __name__=="__main__":main()
