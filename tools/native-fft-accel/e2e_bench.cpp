// XG-FFT-ACCEL-01 offline end-to-end harness, not a real-time test.
#include "xg_fft.h"
#include "xg_offline_pool.h"
#include "xg_stretch.h"
#include "xg_morph.h"
#include "xg_extract.h"
#include "xg_timbre.h"
#include "xg_spectrogram.h"
#include <chrono>
#include <cmath>
#include <fstream>
#include <iostream>
#include <random>
#include <string>
#include <stdexcept>
#include <algorithm>
#include <iomanip>
using PCM=std::vector<std::vector<float>>;
using Clock=std::chrono::steady_clock;
constexpr int sr=48000;
PCM fixture(int len,int channels){
 PCM x(channels,std::vector<float>(len));std::mt19937 g(0x58454e);std::uniform_real_distribution<float>d(-1,1);
 for(int c=0;c<channels;++c)for(int j=0;j<len;++j){
  double t=double(j)/sr, phase=c*.17;
  double fade=std::min({1.,t/.03,(len-j)/(.03*sr)});
  double burst=std::exp(-std::fmod(t,.37)/.008);
  x[c][j]=(float)(fade*(.16*std::sin(2*3.141592653589793*173.3*t+phase)+.12*std::sin(2*3.141592653589793*(443*t+6*t*t)+phase)+.08*std::sin(2*3.141592653589793*3103*t)+.06*burst*d(g)));
 }return x;
}
struct Result{PCM pcm;std::string info;std::vector<uint8_t> levels;};
int main(int argc,char**argv){
 if(argc!=5){std::cerr<<"case workers reps output.bin\n";return 1;}
 std::string kind=argv[1];int slots=std::stoi(argv[2]),reps=std::stoi(argv[3]);
 if(slots<1||reps<1)return 2;
 xg::OfflinePool::global().setConcurrencyLimit(slots);
 int len=kind=="timbre"?sr:sr*12/5;
 int channels=kind=="timbre"?1:2;
 auto input=fixture(len,channels);
 xg::MorphRequest morph; if(kind=="morph"){morph.b=len;morph.frames=5+len/512;morph.channels=channels;morph.excerpt=input;
   auto& f=morph.fields[static_cast<size_t>(xg::MorphFieldId::Dx)];f.assign(channels,std::vector<float>(morph.frames*xg::kMorphRows));
   for(auto&ch:f)for(int k=0;k<morph.frames;k++)std::fill_n(ch.begin()+k*xg::kMorphRows,xg::kMorphRows,k%2?.63f:.24f);
 }
 xg::ExtractRequest ex; if(kind=="extract"){ex.b=len;ex.channels=channels;ex.excerpt=input;ex.opts.mono=false;ex.opts.normalize=false;ex.u0=.12f;ex.u1=.78f;}
 xg::TimbreRequest ti;if(kind=="timbre"){ti.length=len;ti.channels=channels;ti.excerpt=input;ti.hiRes=true;}
 xg::SpectrogramRequest sp;if(kind=="spectrogram"){sp.channels=channels;sp.fftSize=4096;sp.pcmLen=sp.span=len;sp.width=1024;sp.laneH=256;sp.height=sp.laneH*channels;sp.pcm=input;}
 xg::StretchOptions so;so.time=1.5;so.pitch=1.25;so.formant=true;
 auto work=[&]()->Result{
   if(kind=="stretch"){auto q=xg::stretchHybrid(input,sr,so);if(q.cancelled||q.channels.empty())throw std::runtime_error("stretch failed");std::string onsets;for(int a:q.onsets)onsets+=std::to_string(a)+",";return {std::move(q.channels),std::move(onsets),{}};}
   if(kind=="morph"){auto q=xg::renderMorph2D(morph);if(q.cancelled||q.nonFinite||q.channels.empty()||q.peak==0)throw std::runtime_error("morph failed");return {std::move(q.channels),std::to_string(q.peak),{}};}
   if(kind=="extract"){auto q=xg::extractRegion3Band(ex);if(q.cancelled||q.empty||q.channels.empty())throw std::runtime_error("extract failed");return {std::move(q.channels),std::to_string(q.peak)+","+std::to_string(q.gain),{}};}
   if(kind=="timbre"){auto q=xg::analyzeDonorBodyNative(ti);if(!q.ok||q.cancelled||q.json.empty())throw std::runtime_error("timbre failed");return {{},std::move(q.json),{}};}
   if(kind=="spectrogram"){auto q=xg::computeSpectrogramNative(sp);if(!q.ok||q.cancelled||q.levels.empty())throw std::runtime_error("spectrogram failed");return {{},{},std::move(q.levels)};}
   throw std::runtime_error("unknown case");
 };
 auto out=work(); // warmup
 for(int r=0;r<reps;r++){
 #ifdef XG_BENCH_PROFILE
    xg::fftProfileCalls=0;xg::fftProfileNs=0;xg::fftProfilePlanCalls=0;xg::fftProfilePlanNs=0;
 #endif
    auto a=Clock::now();out=work();auto ms=std::chrono::duration<double,std::milli>(Clock::now()-a).count();
    std::cout<<kind<<","<<slots<<","<<r<<","<<std::setprecision(9)<<ms;
 #ifdef XG_BENCH_PROFILE
    std::cout<<","<<xg::fftProfileCalls.load()<<","<<xg::fftProfileNs.load()/1e6<<","<<xg::fftProfilePlanCalls.load()<<","<<xg::fftProfilePlanNs.load()/1e6;
 #endif
    std::cout<<"\n"<<std::flush;
 }
 std::ofstream f(argv[4],std::ios::binary);
 auto write=[&](const auto&buf){uint64_t n=buf.size();f.write((const char*)&n,sizeof(n));if(n)f.write((const char*)buf.data(),n*sizeof(typename std::decay_t<decltype(buf)>::value_type));};
 uint64_t ch=out.pcm.size();f.write((const char*)&ch,sizeof(ch));for(auto&c:out.pcm){if(!std::all_of(c.begin(),c.end(),[](float v){return std::isfinite(v);}))return 3;write(c);}
 write(out.info);write(out.levels);return f?0:4;
}
