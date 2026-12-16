#include "xg_timbre.h"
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
int main(int argc,char**argv){
 if(argc!=7){std::cerr<<"signal rate hiRes workers reps output\n";return 1;}
 std::string kind=argv[1]; int sr=std::stoi(argv[2]),hi=std::stoi(argv[3]),slots=std::stoi(argv[4]),reps=std::stoi(argv[5]);
 xg::OfflinePool::global().setConcurrencyLimit(slots);
 xg::TimbreRequest q;q.sampleRate=sr;q.hiRes=hi;q.start=23;q.length=sr;q.channels=kind=="stereo"?2:1;q.excerpt.assign(q.channels,std::vector<float>(q.start+q.length));
 std::mt19937 gen(731);std::uniform_real_distribution<double>d(-1.,1.);
 const double tau=6.283185307179586;
 for(int i=0;i<q.length;i++){ double t=double(i)/sr;double f=std::min({1.,t/.02,(q.length-i)/(.02*sr)});double v=0;
 if(kind=="voice"||kind=="stereo") {double phase=tau*(113.1*t+1.6*t*t);for(int h=1;h<=32;h++) v+=std::sin(phase*h+.2*h)*(.12*std::exp(-std::pow((h*113.-1100.)/700.,2))+.12/h);v+=.015*d(gen);}
 else if(kind=="low") {v=.25*std::sin(tau*47.7*t)+.12*std::sin(tau*95.4*t)+.05*std::sin(tau*143.1*t);}
 else if(kind=="sweep") {double phase=tau*(54.*t+300.*t*t);v=.21*std::sin(phase)+.1*std::sin(2*phase)+.04*std::sin(3*phase)+.01*d(gen);}
 else if(kind=="noise") v=.2*d(gen);
 else if(kind=="mixed") {v=.16*std::sin(tau*173.3*t)+.12*std::sin(tau*(443*t+6*t*t))+.08*std::sin(tau*3103*t)+.06*std::exp(-std::fmod(t,.37)/.008)*d(gen);}
 else if(kind=="high") v=.2*std::sin(tau*1991.2*t);
 else return 2;
 q.excerpt[0][q.start+i]=float(f*v);if(q.channels==2)q.excerpt[1][q.start+i]=float(f*v*1.1);
 }
 xg::TimbreResult a;
 for(int r=-1;r<reps;r++){auto t=Clock::now();a=xg::analyzeDonorBodyNative(q);double ms=std::chrono::duration<double,std::milli>(Clock::now()-t).count();if(!a.ok||a.cancelled||a.json.empty())return 3;
 if(r>=0)std::cout<<kind<<","<<sr<<","<<hi<<","<<slots<<","<<r<<","<<std::setprecision(10)<<ms<<","<<a.frameCount<<","<<std::setprecision(17)<<a.referenceHz<<"\n"<<std::flush;}
 std::ofstream out(argv[6],std::ios::binary);out<<a.json;return out?0:4;
}
