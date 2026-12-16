#include "xg_stretch.h"
#include "xg_offline_pool.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <string>
using Clock=std::chrono::steady_clock;
constexpr double tau=6.283185307179586;
int main(int argc,char**argv){
 if(argc!=11){std::cerr<<"signal sr channels seconds time pitch formant workers reps output\n";return 1;}
 std::string kind=argv[1];int sr=std::stoi(argv[2]),C=std::stoi(argv[3]),slots=std::stoi(argv[8]),reps=std::stoi(argv[9]);
 int len=std::max(1,int(std::round(sr*std::stod(argv[4]))));
 xg::StretchOptions opt;opt.time=std::stod(argv[5]);opt.pitch=std::stod(argv[6]);opt.formant=std::stoi(argv[7]);
 xg::OfflinePool::global().setConcurrencyLimit(slots);
 std::vector<std::vector<float>> x(C,std::vector<float>(len));
 std::mt19937 rng(0x5847464d);std::uniform_real_distribution<double>d(-1.,1.);
 for(int c=0;c<C;c++)for(int i=0;i<len;i++){
   double t=double(i)/sr, phase=.19*c, v=0;
   double fade=std::min({1.,t/.02,(len-i)/(.02*sr)});
   if(kind=="voice") {double ph=tau*(113.1*t+1.6*t*t)+phase;for(int h=1;h<=32;h++) v+=std::sin(ph*h)*(.12*std::exp(-std::pow((h*113.-1100.)/700.,2))+.12/h);v+=.015*d(rng);}
   else if(kind=="mixed")v=.16*std::sin(tau*173.3*t+phase)+.12*std::sin(tau*(443*t+6*t*t)+phase)+.08*std::sin(tau*3103*t)+.06*std::exp(-std::fmod(t,.37)/.008)*d(rng);
   else if(kind=="noise")v=.2*d(rng);
   else if(kind=="impulses") v=std::exp(-std::fmod(t,.21)/.002)*(.3*d(rng)+.2*std::sin(tau*160*t));
   else if(kind=="silence")v=0;
   else return 2;
   x[c][i]=float(v*fade);
 }
 xg::StretchResult result;
 for(int r=-1;r<reps;r++){
  auto start=Clock::now();result=xg::stretchHybrid(x,sr,opt);double ms=std::chrono::duration<double,std::milli>(Clock::now()-start).count();
  if(result.cancelled||result.channels.size()!=size_t(C))return 3;
  for(const auto&ch:result.channels)if(ch.size()!=size_t(std::max(1,int(std::round(len*opt.time))))||!std::all_of(ch.begin(),ch.end(),[](float v){return std::isfinite(v);}))return 4;
  if(r>=0)std::cout<<kind<<","<<sr<<","<<C<<","<<argv[4]<<","<<opt.time<<","<<opt.pitch<<","<<opt.formant<<","<<slots<<","<<r<<","<<std::setprecision(10)<<ms<<","<<result.channels[0].size()<<","<<result.onsets.size()<<"\n"<<std::flush;
 }
 std::ofstream out(argv[10],std::ios::binary);
 for(const auto&ch:result.channels)out.write(reinterpret_cast<const char*>(ch.data()),ch.size()*sizeof(float));
 uint64_t n=result.onsets.size();out.write(reinterpret_cast<const char*>(&n),sizeof(n));
 if(n)out.write(reinterpret_cast<const char*>(result.onsets.data()),n*sizeof(int));
 return out?0:5;
}
