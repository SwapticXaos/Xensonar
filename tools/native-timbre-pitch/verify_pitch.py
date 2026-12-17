#!/usr/bin/env python3
"""Compare every raw correlation double and pitch result on independent temporary builds."""
import argparse, csv, hashlib, subprocess, tempfile
from pathlib import Path
DRIVER=r'''
#include "instrumented.cpp"
#include <random>
#include <limits>
#include <cmath>
#include <cstdio>
int main() {
    std::mt19937 rng(0x58475054);
    const double rates[]={8000.,11025.,44100.,48000.,96000.,384000.};
    for(double sr:rates) for(bool hires:{false,true})
        for(int len:{7,8,9,65,127,255,513,int(sr*.05),int(sr*.09)+1})
        for(int fixture=0;fixture<5;++fixture) {
            std::vector<double> pcm(len);
            for(int i=0;i<len;++i) {
                double d=double(int(rng()%65536)-32768)/32768.;
                double t=double(i)/sr;
                pcm[i]=fixture==0?0.0:fixture==1?d:fixture==2?std::sin(6.283185307179586*47.7*t):
                    fixture==3?std::sin(6.283185307179586*219.9*t)+0.01*d:d*1e-10;
            }
            const auto pitch=xg::estimateFundamental(pcm.data(),len,sr,hires);
            std::fwrite(&pitch.hz,sizeof(double),1,stdout);
            std::fwrite(&pitch.confidence,sizeof(double),1,stdout);
        }
    return std::ferror(stdout)?1:0;
}
'''
def main():
    p=argparse.ArgumentParser()
    for flag in ("base","candidate","out"):p.add_argument("--"+flag,type=Path,required=True)
    p.add_argument("--compiler",default="g++");a=p.parse_args()
    with tempfile.TemporaryDirectory(prefix="xg-pitch-contract-") as tmp:
        tmp=Path(tmp);hashes={}
        for name,checkout,extra in [("base",a.base,[]),("candidate",a.candidate,[]),("forced_scalar",a.candidate,["-DXG_TIMBRE_FORCE_SCALAR_PITCH"])]:
            graph=checkout.resolve()/"native/graph"
            s=(graph/"xg_timbre.cpp").read_text()
            marker="    std::vector<int> peaks;"
            assert s.count(marker)==1
            s=s.replace(marker,'''    const size_t corrSize = corr.size();
    std::fwrite (&corrSize, sizeof(corrSize), 1, stdout);
    std::fwrite (corr.data(), sizeof(double), corrSize, stdout);
'''+marker)
            d=tmp/name;d.mkdir();(d/"instrumented.cpp").write_text(s);(d/"driver.cpp").write_text(DRIVER)
            exe=d/"driver"
            subprocess.run([a.compiler,"-std=c++20","-O2","-fno-fast-math","-ffp-contract=off","-pthread",*extra,"-I"+str(graph),str(d/"driver.cpp"),"-o",str(exe)],check=True)
            out=d/"raw.bin"
            with out.open("wb") as f:subprocess.run([str(exe)],stdout=f,check=True)
            hashes[name]=(out.stat().st_size,hashlib.sha256(out.read_bytes()).hexdigest())
        with a.out.open("w",newline="") as out:
            w=csv.writer(out);w.writerow(["variant","bytes","sha256","matches_parent"]);w.writerows([[k,*v,v==hashes["base"]] for k,v in hashes.items()])
        if any(v!=hashes["base"] for v in hashes.values()):raise SystemExit("pitch correlation or result bit mismatch")
        print("Raw correlation and pitch output parity: PASS (540 calls per build)")
if __name__=="__main__":main()
