// XG-FFT-ACCEL-01: no FFTW dependency; compare parent and candidate on identical workload.
// Build as documented in tools/native-fft-accel/README.md.
#include "xg_fft.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <iomanip>
#include <iostream>
#include <random>
#include <vector>
#include <string>
using Clock=std::chrono::steady_clock;
double us(Clock::time_point a, Clock::time_point b){return std::chrono::duration<double,std::micro>(b-a).count();}
double pct(std::vector<double> x,double q){std::sort(x.begin(),x.end());return x[(size_t)std::ceil(q*x.size())-1];}
int main(int argc,char** argv){
 std::cout<<"n,backend,reps,median_us,p95_us,median_plan_us\n"<<std::setprecision(10);
 for(int n:{256,512,1024,2048,4096,8192,16384,32768,65536,131072}){
  std::mt19937_64 gen(0x58454eULL+n);std::uniform_real_distribution<double>d(-1.,1.);
  std::vector<double> ar(n),ai(n),r(n),i(n);for(int j=0;j<n;++j){ar[j]=d(gen);ai[j]=d(gen);}
  int reps=std::clamp(10000000/n,80,4000);
#ifdef XG_BENCH_PARENT
  std::vector<std::string> names{"parent"};
#else
  std::vector<std::string> names{"reference","auto"};
  if(xg::FftPlan::supportsBackend(xg::FftBackend::SSE2))names.push_back("sse2");
  if(xg::FftPlan::supportsBackend(xg::FftBackend::AVX))names.push_back("avx");
#endif
  if(argc>1){std::string requested=argv[1];if(std::find(names.begin(),names.end(),requested)==names.end())return 3;names={requested};}
  std::vector<xg::FftPlan> plans;std::vector<std::vector<double>> t(names.size()),pt(names.size());
  for(size_t k=0;k<names.size();k++){
    auto make=[&]{
#ifdef XG_BENCH_PARENT
      return xg::FftPlan(n);
#else
      return xg::FftPlan(n,names[k]=="reference"?xg::FftBackend::Reference:names[k]=="sse2"?xg::FftBackend::SSE2:names[k]=="avx"?xg::FftBackend::AVX:xg::FftBackend::Auto);
#endif
    };
    plans.push_back(make());
    for(int z=0;z<20;z++){auto a=Clock::now();auto p=make();auto b=Clock::now();if(!p.valid())return 2;pt[k].push_back(us(a,b));}
  }
  for(int j=-20;j<reps;++j){
   for(size_t x=0;x<plans.size();x++){
    size_t k=(x+size_t(j+20))%plans.size();
    std::copy(ar.begin(),ar.end(),r.begin());std::copy(ai.begin(),ai.end(),i.begin());
    auto a=Clock::now();plans[k].forward(r.data(),i.data());auto b=Clock::now();
    if(j>=0)t[k].push_back(us(a,b));
   }
  }
  for(size_t k=0;k<plans.size();k++)
   std::cout<<n<<","<<names[k]<<","<<reps<<","<<pct(t[k],.5)<<","<<pct(t[k],.95)<<","<<pct(pt[k],.5)<<"\n"<<std::flush;
 }
}
