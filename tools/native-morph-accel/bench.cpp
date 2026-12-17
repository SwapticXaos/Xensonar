#include "xg_morph.h"
#include "xg_offline_pool.h"
#include <algorithm>
#include <chrono>
#include <cmath>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <stdexcept>
#include <string>
using namespace xg;
using Clock=std::chrono::steady_clock;
MorphRequest makeCase(const std::string& kind){
 MorphRequest q; q.channels=(kind=="mono"||kind=="short"||kind=="silence")?1:2;
 q.sampleRate=kind=="rate96"?96000:kind=="rate44"?44100:48000;
 int len=kind=="short"?4097:kind=="long"?int(q.sampleRate*5.2):int(q.sampleRate*2.4);
 q.b=len; q.frames=5+(len+511)/512;
 q.excerpt.assign(q.channels,std::vector<float>(len));
 std::mt19937 gen(0x58454e);std::uniform_real_distribution<float>d(-1,1);
 for(int c=0;c<q.channels;++c)for(int j=0;j<len;++j){
  double t=j/q.sampleRate,phase=c*.17;
  double fade=std::min({1.,t/.03,(len-j)/(.03*q.sampleRate)}),burst=std::exp(-std::fmod(t,.37)/.008);
  q.excerpt[c][j]=kind=="silence"?0.f:float(fade*(.16*std::sin(6.283185307179586*173.3*t+phase)+.12*std::sin(6.283185307179586*(443*t+6*t*t)+phase)+.08*std::sin(6.283185307179586*3103*t)+.06*burst*d(gen)));
 }
 auto field=[&](MorphFieldId id,auto value){
  auto& v=q.fields[size_t(id)];v.assign(q.channels,std::vector<float>(q.frames*kMorphRows));
  for(int c=0;c<q.channels;++c)for(int m=0;m<q.frames;++m)for(int r=0;r<kMorphRows;++r)v[c][m*kMorphRows+r]=float(value(c,m,r));
 };
 if(kind=="neutral")return q;
 if(kind=="gain"){field(MorphFieldId::Gain,[](int,int m,int r){return (m%7==0&&r>100&&r<320)?.7:1.;});return q;}
 if(kind=="vertical"){field(MorphFieldId::Dy,[](int,int m,int r){return .037*std::sin(m*.09+r*.012);});q.opts.formantLock=true;return q;}
 if(kind=="dx"){field(MorphFieldId::Dx,[](int,int m,int){return m%2?.63:.24;});return q;}
 if(kind=="integer")q.opts.exactTime=false;
 if(kind=="mono"||kind=="short")q.opts.highBand=false;
 q.opts.formantLock=true;
 field(MorphFieldId::Dx,[&](int c,int m,int r){if(kind=="sparse"&&(r<180||r>200||m%9>1))return 0.;return 1.7*std::sin(.037*m+.018*r+(kind=="stereo"?.27*c:0));});
 field(MorphFieldId::Dy,[&](int c,int m,int r){if(kind=="sparse"&&(r<180||r>200||m%9>1))return 0.;return .043*std::cos(.061*m-.007*r+(kind=="stereo"?.1*c:0));});
 if(kind=="layers"){
  q.opts.crossFuse=true;
  field(MorphFieldId::Lg,[](int,int m,int r){return (r>90&&r<400)?.22+.09*std::sin(m*.08):0.;});
  field(MorphFieldId::Lx,[](int,int m,int r){return .7*std::cos(m*.06+r*.008);});
  field(MorphFieldId::Ly,[](int,int m,int r){return .013*std::sin(m*.05+r*.02);});
  field(MorphFieldId::Lg1,[](int,int m,int r){return r>200&&r<470?.15:0.;});
  field(MorphFieldId::Lx1,[](int,int m,int r){return -.9*std::cos(m*.04-r*.01);});
  field(MorphFieldId::Ly1,[](int,int m,int r){return -.025*std::sin(m*.02+r*.01);});
  field(MorphFieldId::Lv,[](int,int,int r){return r>100&&r<380?.2:0.;});
  field(MorphFieldId::Pin,[](int,int m,int r){return m%10<4&&r>230&&r<270?.5:0.;});
 }
 return q;
}
int main(int argc,char**argv){
 if(argc!=5)return 2;
 std::string kind=argv[1];int slots=std::stoi(argv[2]),reps=std::stoi(argv[3]);
 xg::OfflinePool::global().setConcurrencyLimit(slots);
 auto q=makeCase(kind);MorphResult out;
 out=renderMorph2D(q);
 for(int r=0;r<reps;++r){
  auto t=Clock::now();out=renderMorph2D(q);auto ms=std::chrono::duration<double,std::milli>(Clock::now()-t).count();
  if(out.cancelled||out.nonFinite||out.channels.size()!=size_t(q.channels))return 3;
  std::cout<<kind<<","<<slots<<","<<r<<","<<std::setprecision(10)<<ms<<"\n";
 }
 std::ofstream f(argv[4],std::ios::binary);
 f.write((char*)&out.peak,sizeof(out.peak));f.write((char*)&out.nonFinite,sizeof(out.nonFinite));
 for(auto&c:out.channels){if(c.size()!=size_t(q.b-q.a)||!std::all_of(c.begin(),c.end(),[](float v){return std::isfinite(v);}))return 4;f.write((char*)c.data(),c.size()*sizeof(float));}
 return f?0:5;
}
