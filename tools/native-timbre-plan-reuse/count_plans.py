#!/usr/bin/env python3
"""Count actual constructors and extra retained table bytes in temporary source copies."""
import argparse, csv, subprocess, tempfile
from pathlib import Path
BENCH=Path(__file__).resolve().parent.parent/"native-timbre-ab/bench.cpp"
def main():
    p=argparse.ArgumentParser()
    for flag in ("base","candidate","out"):p.add_argument("--"+flag,type=Path,required=True)
    p.add_argument("--compiler",default="g++")
    a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix="xg-timbre-plans-") as tmp:
        tmp=Path(tmp);bins={}
        for name,checkout in [("base",a.base),("candidate",a.candidate)]:
            graph=checkout.resolve()/"native/graph"
            s=(graph/"xg_timbre.cpp").read_text()
            start=s.index("struct RealFft");end=s.index("struct EventSpan",start)
            body=s[start:end]
            # Count successful construction; no timing claims from instrumented runs.
            if name=="candidate":
                assert "previousPlan.n == n" in body
            body=body.replace("plan = FftPlan (n);",'plan = FftPlan (n); std::fprintf (stderr, "build,%d\\n", n);')
            if name=="candidate":
                body=body.replace("        re.resize ((size_t) n);",'''        const size_t extra = previousPlan.rev.capacity() * sizeof(int)
                           + (previousPlan.cosT.capacity() + previousPlan.sinT.capacity()) * sizeof(double);
        std::fprintf (stderr, "retained,%zu\\n", extra);
        re.resize ((size_t) n);''',1)
            else:
                body=body.replace("        re.resize ((size_t) n);",'        std::fprintf (stderr, "retained,0\\n");\n        re.resize ((size_t) n);',1)
            f=tmp/f"{name}.cpp";f.write_text(s[:start]+body+s[end:])
            bins[name]=tmp/name
            subprocess.run([a.compiler,"-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread","-I"+str(graph),str(BENCH),str(f),"-o",str(bins[name])],check=True)
        with a.out.open("w",newline="") as out:
            w=csv.writer(out);w.writerow(["variant","signal","sample_rate","hi_res","workers","plan_builds_per_analysis","max_extra_table_bytes_per_worker"])
            for signal in ("voice","mixed","low","noise","sweep"):
                for slots in (1,4):
                    for name,exe in bins.items():
                        q=subprocess.run([str(exe),signal,"48000","1",str(slots),"1",str(tmp/"out.json")],check=True,text=True,capture_output=True)
                        rows=list(csv.reader(q.stderr.splitlines()))
                        builds=sum(x[0]=="build" for x in rows)
                        extra=max(int(x[1]) for x in rows if x[0]=="retained")
                        assert builds%2==0
                        w.writerow([name,signal,48000,1,slots,builds//2,extra])
                        out.flush()
if __name__=="__main__":main()
