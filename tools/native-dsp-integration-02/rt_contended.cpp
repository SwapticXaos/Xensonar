/* Headless paced genuine xg::Engine graph vs same-process production offline jobs.
   Not a physical-device, actual UI/bridge, or OS real-time scheduling measurement. */
#include "xg_engine.h"
#include "xg_offline_pool.h"
#include "xg_stretch.h"
#include "xg_morph.h"
#include "xg_timbre.h"
#include <algorithm>
#include <atomic>
#include <bit>
#include <chrono>
#include <cmath>
#include <ctime>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <sstream>
#include <stdexcept>
#include <thread>
#include <vector>
using Clock=std::chrono::steady_clock;
constexpr int rate=48000;
constexpr int block=xg::kQuantum;
constexpr double block_us=1000000.0*block/rate;
static double us(Clock::duration d){return std::chrono::duration<double,std::micro>(d).count();}
static void require(bool b,const char* why){if(!b)throw std::runtime_error(why);}
struct Work {
 std::vector<std::vector<float>> input;
 xg::MorphRequest morph;
 xg::TimbreRequest timbre;
 xg::StretchOptions stretch;
 Work(){
  const int len=rate*12/5;
  input.assign(2,std::vector<float>(len));
  std::mt19937 gen(0x58454e);std::uniform_real_distribution<float>d(-1,1);
  for(int c=0;c<2;++c)for(int j=0;j<len;++j){
   double t=double(j)/rate,ph=c*.17;
   double fade=std::min({1.,t/.03,(len-j)/(.03*rate)});
   input[c][j]=float(fade*(.16*std::sin(6.283185307179586*173.3*t+ph)+.12*std::sin(6.283185307179586*(443*t+6*t*t)+ph)+.08*std::sin(6.283185307179586*3103*t)+.06*std::exp(-std::fmod(t,.37)/.008)*d(gen)));
  }
  stretch.time=1.5;stretch.pitch=1.25;stretch.formant=true;
  morph.b=len;morph.frames=5+len/512;morph.channels=2;morph.excerpt=input;morph.opts.formantLock=true;
  auto field=[&](xg::MorphFieldId id,auto value){
   auto& f=morph.fields[size_t(id)];f.assign(2,std::vector<float>(morph.frames*xg::kMorphRows));
   for(auto& c:f)for(int m=0;m<morph.frames;++m)for(int r=0;r<xg::kMorphRows;++r)c[m*xg::kMorphRows+r]=float(value(m,r));
  };
  field(xg::MorphFieldId::Dx,[](int m,int r){return 1.7*std::sin(.037*m+.018*r);});
  field(xg::MorphFieldId::Dy,[](int m,int r){return .043*std::cos(.061*m-.007*r);});
  timbre.length=rate;timbre.channels=1;timbre.excerpt={std::vector<float>(input[0].begin(),input[0].begin()+rate)};timbre.hiRes=true;
 }
 bool run(int i)const{
  if(i==0){auto q=xg::stretchHybrid(input,rate,stretch);return !q.cancelled&&!q.channels.empty();}
  if(i==1){auto q=xg::renderMorph2D(morph);return !q.cancelled&&!q.nonFinite&&q.peak>0&&!q.channels.empty();}
  auto q=xg::analyzeDonorBodyNative(timbre);return q.ok&&!q.cancelled&&!q.json.empty();
 }
};
static std::string setup(){
 std::ostringstream s;s<<"[[\"create\",1,\"compressor\",{}],[\"connect\",1,0,0,0]";
 // 32 sustained voices, each oscillator -> lowpass -> gain -> stereo pan -> shared compressor.
 for(int i=0;i<32;++i){
  int o=10+4*i,f=o+1,g=o+2,p=o+3;double hz=55.*std::pow(2.,double(i%24)/12.);
  s<<",[\"create\","<<o<<",\"oscillator\",{\"type\":\"sawtooth\",\"frequency\":"<<hz<<"}]"
   <<",[\"create\","<<f<<",\"biquad\",{\"type\":\"lowpass\",\"frequency\":"<<1100+30*i<<"}]"
   <<",[\"create\","<<g<<",\"gain\",{\"gain\":0.008}]"
   <<",[\"create\","<<p<<",\"stereopanner\",{\"pan\":"<<(i%7-3)*.2<<"}]"
   <<",[\"connect\","<<o<<","<<f<<",0,0],[\"connect\","<<f<<","<<g<<",0,0],[\"connect\","<<g<<","<<p<<",0,0],[\"connect\","<<p<<",1,0,0]"
   <<",[\"start\","<<o<<",0,null,null]";
 }
 s<<"]";return s.str();
}
struct Job{int type;double begin,end;bool valid;};
struct Sample{int index;double late,render,finish;};
int main(int argc,char**argv){
 if(argc!=4){std::cerr<<"usage: rt_contended slots(0/1/4) seconds out_prefix\n";return 2;}
 try{
  int slots=std::stoi(argv[1]);double seconds=std::stod(argv[2]);std::string prefix=argv[3];
  require(slots==0||slots==1||slots==4,"unsupported slots");require(seconds>=1&&seconds<=30,"invalid duration");
  xg::OfflinePool::global().setConcurrencyLimit(slots?slots:1);
  Work work;xg::Engine eng(rate,2);std::string err;
  if(!eng.post(setup(),&err))throw std::runtime_error("graph setup: "+err);
  float l[block]{},r[block]{};float* out[]={l,r};
  for(int i=0;i<64;i++){eng.renderQuantum(out,2);eng.collect();}
  eng.setLiveMode(true);float warmPeak=0;for(float x:l)warmPeak=std::max(warmPeak,std::abs(x));
  require(warmPeak>0&&warmPeak<1,"no live signal or overload");
  const int n=int(seconds*rate/block);
  std::vector<Sample> samples;samples.reserve(n);std::vector<Job> jobs;jobs.reserve(200);
  auto offset=[](int i){return std::chrono::duration_cast<Clock::duration>(std::chrono::duration<double>(double(i)*block/rate));};
  const auto start=Clock::now()+std::chrono::milliseconds(200),end=start+offset(n);
  std::atomic<bool> failed{false};
  std::thread worker;
  if(slots)worker=std::thread([&]{
   std::this_thread::sleep_until(start);
   for(int i=0;Clock::now()<end;++i){
    const auto a=Clock::now();bool ok=false;
    try{ok=work.run(i%3);}catch(...){failed=true;break;}
    const auto b=Clock::now();jobs.push_back({i%3,us(a-start)/1000.,us(b-start)/1000.,ok});
    if(!ok){failed=true;break;}
   }
  });
  std::this_thread::sleep_until(start);
  auto cpu0=std::clock();
  uint64_t hash=14695981039346656037ull;float peak=0;bool finite=true;
  for(int i=0;i<n;++i){
   const auto planned=start+offset(i);
   std::this_thread::sleep_until(planned);
   const auto a=Clock::now();eng.renderQuantum(out,2);const auto b=Clock::now();
   samples.push_back({i,us(a-planned),us(b-a),us(b-planned)});
   for(int ch=0;ch<2;ch++)for(int k=0;k<block;k++){
    const float x=out[ch][k];finite&=std::isfinite(x);peak=std::max(peak,std::abs(x));
    hash^=std::bit_cast<uint32_t>(x);hash*=1099511628211ull;
   }
  }
  std::this_thread::sleep_until(end);
  auto cpu1=std::clock();
  if(worker.joinable())worker.join();
  require(!failed&&finite&&peak>0&&peak<1,"signal or offline job failed");
  std::ofstream f(prefix+"_callbacks.csv");f<<"index,late_us,render_us,finish_from_planned_us\n"<<std::setprecision(10);
  for(auto&v:samples)f<<v.index<<","<<v.late<<","<<v.render<<","<<v.finish<<"\n";
  std::ofstream g(prefix+"_jobs.csv");g<<"operation,start_ms,end_ms,wall_ms,finished_in_window\n"<<std::setprecision(10);
  const char* names[]={"stretch","morph","timbre"};int count=0;
  for(auto&j:jobs){bool done=j.end<=us(end-start)/1000.;count+=done;g<<names[j.type]<<","<<j.begin<<","<<j.end<<","<<j.end-j.begin<<","<<done<<"\n";}
  std::vector<double> rt,finish,late;int misses=0,computeMiss=0;
  for(auto&v:samples){rt.push_back(v.render);finish.push_back(v.finish);late.push_back(v.late);misses+=v.finish>block_us;computeMiss+=v.render>block_us;}
  auto pct=[](std::vector<double> v,double p){std::sort(v.begin(),v.end());return v[std::min(v.size()-1,size_t(std::ceil(p*v.size())-1))];};
  std::cout<<std::setprecision(9)<<slots<<","<<n<<","<<pct(rt,.5)<<","<<pct(rt,.95)<<","<<pct(rt,.99)<<","<<pct(rt,1)<<","<<pct(late,.99)<<","<<pct(finish,.99)<<","<<misses<<","<<computeMiss<<","<<double(cpu1-cpu0)/CLOCKS_PER_SEC*1000<<","<<count<<","<<peak<<","<<hash<<","<<xg::OfflinePool::global().stats().peakConcurrent<<"\n";
 }catch(const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
}
