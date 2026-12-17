#include "xg_stretch.h"
#include "xg_offline_pool.h"
#include <chrono>
#include <ctime>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <string>
#include <vector>
#include <algorithm>
#include <iomanip>
#ifdef XEN_BENCH_SIGNALSMITH
#include "signalsmith-stretch.h"
#endif
// Public Rubber Band C ABI. Offline, explicit engine, no internal threading.
extern "C" {
struct RubberBandState_;
typedef RubberBandState_* RubberBandState;
RubberBandState rubberband_new(unsigned,unsigned,int,double,double);
void rubberband_delete(RubberBandState);
int rubberband_get_engine_version(RubberBandState);
void rubberband_set_expected_input_duration(RubberBandState,unsigned);
void rubberband_set_max_process_size(RubberBandState,unsigned);
void rubberband_study(RubberBandState,const float*const*,unsigned,int);
void rubberband_process(RubberBandState,const float*const*,unsigned,int);
int rubberband_available(RubberBandState);
unsigned rubberband_retrieve(RubberBandState,float*const*,unsigned);
}
using PCM=std::vector<std::vector<float>>;
using Clock=std::chrono::steady_clock;
PCM rb(const PCM& x,unsigned sr,double time,double pitch,bool formant,int engine){
 const unsigned C=x.size(),N=x[0].size(),B=1024;
 int flags=0x10000 | (engine==3?0x20000000:0) | (formant?0x01000000:0) | 0x02000000 | (C==2?0x10000000:0);
 auto s=rubberband_new(sr,C,flags,time,pitch);
 if(!s||rubberband_get_engine_version(s)!=engine)throw std::runtime_error("Rubber Band engine unavailable");
 struct Guard { RubberBandState s; ~Guard(){rubberband_delete(s);} } guard{s};
 rubberband_set_expected_input_duration(s,N);rubberband_set_max_process_size(s,B);
 std::vector<const float*> ptr(C);
 auto set=[&](unsigned off){for(unsigned c=0;c<C;c++)ptr[c]=x[c].data()+off;};
 for(unsigned off=0;off<N;off+=B){unsigned m=std::min(B,N-off);set(off);rubberband_study(s,ptr.data(),m,off+m==N);}
 PCM out(C),tmp(C,std::vector<float>(B));std::vector<float*> dest(C);for(unsigned c=0;c<C;c++)dest[c]=tmp[c].data();
 auto drain=[&]{while(rubberband_available(s)>0){unsigned wanted=std::min<int>(B,rubberband_available(s));unsigned m=rubberband_retrieve(s,dest.data(),wanted);if(!m)throw std::runtime_error("RB no advance");for(unsigned c=0;c<C;c++)out[c].insert(out[c].end(),tmp[c].begin(),tmp[c].begin()+m);}};
 for(unsigned off=0;off<N;off+=B){unsigned m=std::min(B,N-off);set(off);rubberband_process(s,ptr.data(),m,off+m==N);drain();}
 drain();if(rubberband_available(s)!=-1)throw std::runtime_error("Rubber Band did not complete");return out;
}
#ifdef XEN_BENCH_SIGNALSMITH
PCM ss(const PCM& x,unsigned sr,double time,double pitch,bool formant){
 signalsmith::stretch::SignalsmithStretch<float> s(0x58454eL);
 s.presetDefault(x.size(),float(sr));s.setTransposeFactor(float(pitch));
 if(formant)s.setFormantFactor(1.f,true); // automatic formant base, no oracle f0
 int target=(int)std::llround(x[0].size()*time);
 PCM out(x.size(),std::vector<float>(target));
 if(!s.exact(x,int(x[0].size()),out,target))throw std::runtime_error("Signalsmith exact input too short");
 return out;
}
#endif
int main(int argc,char**argv){
 try{
 if(argc!=11)throw std::runtime_error("engine input.raw output.raw sr channels frames time pitch formant reps");
 std::string engine=argv[1];unsigned sr=std::stoul(argv[4]),C=std::stoul(argv[5]),N=std::stoul(argv[6]);double time=std::stod(argv[7]),pitch=std::stod(argv[8]);bool formant=std::stoi(argv[9]);int reps=std::stoi(argv[10]);
 PCM in(C,std::vector<float>(N)),out;std::ifstream f(argv[2],std::ios::binary);for(auto&c:in)if(!f.read((char*)c.data(),N*sizeof(float)))throw std::runtime_error("short input");
 if(engine=="xg1"||engine=="xg4") xg::OfflinePool::global().setConcurrencyLimit(engine=="xg1"?1:4);
 for(int k=-1;k<reps;k++){
  auto cpu=std::clock();auto start=Clock::now();
  if(engine=="xg1"||engine=="xg4"){
   xg::StretchOptions opt;opt.time=time;opt.pitch=pitch;opt.formant=formant;
   auto r=xg::stretchHybrid(in,sr,opt);if(r.cancelled)throw std::runtime_error("cancelled");out=std::move(r.channels);
  }
#ifdef XEN_BENCH_SIGNALSMITH
  else if(engine=="ss")out=ss(in,sr,time,pitch,formant);
#endif
  else if(engine=="rb2"||engine=="rb3")out=rb(in,sr,time,pitch,formant,engine=="rb2"?2:3);else throw std::runtime_error("unknown engine");
  double wall=std::chrono::duration<double,std::milli>(Clock::now()-start).count(),cpums=1000.*(std::clock()-cpu)/CLOCKS_PER_SEC;
  if(out.size()!=C||out.empty()||out[0].empty())throw std::runtime_error("no output");
  for(auto&ch:out)if(ch.size()!=out[0].size())throw std::runtime_error("channel length mismatch");
  std::cout<<std::setprecision(10)<<k<<","<<wall<<","<<cpums<<","<<out[0].size()<<"\n"<<std::flush;
 }
 std::ofstream o(argv[3],std::ios::binary);for(auto&c:out)if(!o.write((char*)c.data(),c.size()*sizeof(float)))throw std::runtime_error("write error");
 }catch(const std::exception&e){std::cerr<<e.what()<<"\n";return 1;}
}
