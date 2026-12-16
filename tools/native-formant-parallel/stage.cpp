// Direct formant-stage harness; private implementation included only in this test TU.
// Build with -I path/to/native/graph, do not link xg_stretch.cpp separately.
#include "xg_stretch.cpp"
#include <chrono>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <random>
#include <atomic>
#include <thread>
using PCM=std::vector<std::vector<float>>;
using Clock=std::chrono::steady_clock;
constexpr double tau=6.283185307179586;
PCM tone(int len,int sr,int channels,double f){
    PCM x(channels,std::vector<float>(len));
    std::mt19937 rng(0x46524d54);std::uniform_real_distribution<double>d(-1.,1.);
    for(int c=0;c<channels;++c)for(int t=0;t<len;++t){
        double seconds=double(t)/sr;double phase=tau*f*seconds+.13*c;
        x[c][t]=float(.2*std::sin(phase)+.12*std::sin(phase*3)+.04*std::sin(phase*7)+.02*d(rng));
    }
    return x;
}
bool equal(const PCM&a,const PCM&b){
    if(a.size()!=b.size())return false;
    for(size_t c=0;c<a.size();c++)if(a[c].size()!=b[c].size()||std::memcmp(a[c].data(),b[c].data(),a[c].size()*sizeof(float)))return false;
    return true;
}
bool finite(const PCM&a){for(const auto&c:a)for(float s:c)if(!std::isfinite(s))return false;return true;}
int verify(){
    auto& pool=xg::OfflinePool::global();int cases=0;
    for(int sr:{8000,44100,48000,96000,384000}){
        int N=1;while(N<int(std::round(2048.*sr/48000.)))N*=2;
        const int H=N/4;
        for(int ch:{1,2})for(int len:{1,31*H,32*H-1,32*H,32*H+1,65*H+7}){
            double time=1.37;auto original=tone(std::max(1,int(len/time)),sr,ch,173.3);
            auto shifted=tone(len,sr,ch,249.7);pool.setConcurrencyLimit(1);
            auto ref=xg::preserveFormants(shifted,original,sr,time,{});
            if(!finite(ref))return 2;
            for(int slots:{2,4,8}){
                pool.setConcurrencyLimit(slots);pool.resetStats();
                auto q=xg::preserveFormants(shifted,original,sr,time,{});
                if(!finite(q)||!equal(q,ref)||pool.stats().peakConcurrent>size_t(slots))return 3;
                cases++;
            }
        }
    }
    // Monotonic mid-stage cancellation, including skipped queued chunks.
    auto original=tone(48000,48000,2,173.3);auto shifted=tone(72000,48000,2,249.7);
    pool.setConcurrencyLimit(4);std::atomic<int> calls{0};bool didCancel=false;
    try{(void)xg::preserveFormants(shifted,original,48000,1.5,[&]{return calls.fetch_add(1)>=12;});}
    catch(const xg::StretchCancelled&){didCancel=true;}
    if(!didCancel)return 4;
    // Two simultaneous formant jobs must keep the original output and share the cap.
    pool.setConcurrencyLimit(1);auto ref=xg::preserveFormants(shifted,original,48000,1.5,{});
    pool.setConcurrencyLimit(4);pool.resetStats();PCM a,b;
    std::thread ta([&]{a=xg::preserveFormants(shifted,original,48000,1.5,{});});
    std::thread tb([&]{b=xg::preserveFormants(shifted,original,48000,1.5,{});});
    ta.join();tb.join();
    if(!equal(a,ref)||!equal(b,ref)||pool.stats().peakConcurrent>4)return 5;
    std::cout<<"formant stage: "<<cases<<" worker/boundary checks, cancellation and concurrent jobs PASS\n";
    return 0;
}
int main(int argc,char**argv){
    if(argc==2&&std::string(argv[1])=="verify")return verify();
    if(argc!=7){std::cerr<<"sr channels seconds workers reps output\n";return 1;}
    int sr=std::stoi(argv[1]),ch=std::stoi(argv[2]),n=int(std::round(sr*std::stod(argv[3]))),slots=std::stoi(argv[4]),reps=std::stoi(argv[5]);
    auto original=tone(std::max(1,int(n/1.5)),sr,ch,173.3);auto shifted=tone(n,sr,ch,249.7);PCM q;
    xg::OfflinePool::global().setConcurrencyLimit(slots);
    for(int rep=-1;rep<reps;rep++){
        auto t=Clock::now();q=xg::preserveFormants(shifted,original,sr,1.5,{});
        double ms=std::chrono::duration<double,std::milli>(Clock::now()-t).count();
        if(!finite(q))return 6;
        if(rep>=0)std::cout<<sr<<","<<ch<<","<<argv[3]<<","<<slots<<","<<rep<<","<<std::setprecision(10)<<ms<<"\n";
    }
    std::ofstream out(argv[6],std::ios::binary);
    for(auto&c:q)out.write(reinterpret_cast<char*>(c.data()),c.size()*sizeof(float));
    return out?0:7;
}
