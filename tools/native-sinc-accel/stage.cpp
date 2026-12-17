// Test-only access to the actual private native resampler.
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
PCM fixture(int len,int ch){
    PCM x(ch,std::vector<float>(len));
    std::mt19937 rng(0x58475349);std::uniform_real_distribution<double>d(-1.,1.);
    for(int c=0;c<ch;c++)for(int i=0;i<len;i++)
        x[c][i]=float(.3*std::sin(.045*i+.17*c)+.1*std::sin(.12*i)+.03*d(rng));
    return x;
}
PCM render(const PCM& x,double step,int outLen,const xg::SincTable& tab,const std::function<bool()>& cancel={}){
#ifdef XG_BENCH_BATCHED_RENDER
    return xg::resampleSincChannels(x,step,outLen,tab,cancel);
#else
    PCM y(x.size());for(size_t c=0;c<x.size();c++)y[c]=xg::resampleSinc(x[c],step,outLen,tab,cancel);return y;
#endif
}
bool equal(const PCM&a,const PCM&b){
    if(a.size()!=b.size())return false;
    for(size_t c=0;c<a.size();c++)if(a[c].size()!=b[c].size()||std::memcmp(a[c].data(),b[c].data(),a[c].size()*sizeof(float)))return false;
    return true;
}
bool finite(const PCM&a){for(const auto&c:a)for(float s:c)if(!std::isfinite(s))return false;return true;}
// Independent direct reference, same unpaired formula and tap order as the pinned parent.
xg::SincTable referenceTable(double step){
    xg::SincTable st;const double cut=std::min(1.0,1.0/step)*.97;
    st.half=int(std::ceil(32.0/cut));st.span=2*st.half+1;
    constexpr int PH=xg::SincTable::kPhases;constexpr double beta=9.;
    const double i0Beta=xg::besselI0(beta);
    st.tab.resize(size_t(st.span)*(PH+1));
    for(int ph=0;ph<=PH;ph++)for(int k=-st.half;k<=st.half;k++){
        const double d=double(k)-double(ph)/PH;
        const double u=d/(st.half+1);
        const double win=std::abs(u)>=1.?0.:xg::besselI0(beta*std::sqrt(1.-u*u))/i0Beta;
        const double s=d==0.?cut:std::sin(xg::kPi*cut*d)/(xg::kPi*d);
        st.tab[size_t(ph*st.span+k+st.half)]=s*win;
    }
    return st;
}
PCM referenceRender(const PCM&x,double step,int outLen,const xg::SincTable&st){
    PCM out(x.size(),std::vector<float>(outLen));
    constexpr int PH=xg::SincTable::kPhases;
    for(size_t c=0;c<x.size();c++)for(int n=0;n<outLen;n++){
        const double pos=n*step;const int i=int(std::floor(pos));const double fr=pos-i;
        const double f=fr*PH;const int p0=int(std::floor(f));const double pf=f-p0;
        const int o0=p0*st.span,o1=std::min(PH,p0+1)*st.span;double v=0;
        for(int k=-st.half;k<=st.half;k++){
            const int t=i-k;if(t<0||t>=int(x[c].size()))continue;
            const int idx=-k+st.half;
            v+=x[c][t]*(st.tab[size_t(o0+idx)]*(1.-pf)+st.tab[size_t(o1+idx)]*pf);
        }
        out[c][n]=float(v);
    }
    return out;
}
bool sameTable(const xg::SincTable&a,const xg::SincTable&b){
    return a.half==b.half&&a.span==b.span&&a.tab.size()==b.tab.size()&&!std::memcmp(a.tab.data(),b.tab.data(),a.tab.size()*sizeof(double));
}
int verify(){
    auto&pool=xg::OfflinePool::global();int tables=0,cases=0;size_t coefficients=0;
    for(double step:{.125,.25,.5,.75,.99999,1.,1.00001,1.125,1.25,1.33333333333333,1.5,2.,2.718281828459,3.,4.,5.,6.}){
        auto a=referenceTable(step),b=xg::prepareSincTable(step);if(!sameTable(a,b))return 2;
        ++tables;coefficients+=a.tab.size();
    }
    for(int ch:{1,2})for(int count:{1,7,1023,1024,4095,4096,4097,8193})for(double desired:{.25,1.25,4.}){
        int len=std::max(1,int(std::round(count*desired)));double step=double(len)/count;
        auto tab=xg::prepareSincTable(step);auto refTab=referenceTable(step);
        if(!sameTable(tab,refTab))return 3;
        auto x=fixture(len,ch);auto ref=referenceRender(x,step,count,refTab);
        for(int slots:{1,2,4,8}){
            pool.setConcurrencyLimit(slots);pool.resetStats();auto y=render(x,step,count,tab);
            if(!finite(y)||!equal(y,ref)||pool.stats().peakConcurrent>size_t(slots))return 4;
            ++cases;
        }
    }
    // Cancel partway through (monotonic across concurrent callers).
    auto tab=xg::prepareSincTable(1.25);auto x=fixture(60000,2);pool.setConcurrencyLimit(4);
    std::atomic<int> calls{0};bool cancelled=false;
    try{(void)render(x,1.25,48000,tab,[&]{return calls.fetch_add(1)>=12;});}
    catch(const xg::StretchCancelled&){cancelled=true;}
    if(!cancelled)return 5;
    // Concurrent exports share the cap; the same table is safe to share read-only.
    auto ref=referenceRender(x,1.25,48000,tab);PCM a,b;pool.resetStats();
    std::thread ta([&]{a=render(x,1.25,48000,tab);}),tb([&]{b=render(x,1.25,48000,tab);});
    ta.join();tb.join();if(!equal(a,ref)||!equal(b,ref)||pool.stats().peakConcurrent>4)return 6;
    std::cout<<tables<<" exact tables ("<<coefficients<<" coefficients), "<<cases<<" PCM/worker/boundary checks, cancellation and concurrent exports PASS\n";
    return 0;
}
int main(int argc,char**argv){
    if(argc==2&&std::string(argv[1])=="verify")return verify();
    if(argc!=7){std::cerr<<"step channels output_samples workers reps output\n";return 1;}
    double desired=std::stod(argv[1]);int ch=std::stoi(argv[2]),n=std::stoi(argv[3]),slots=std::stoi(argv[4]),reps=std::stoi(argv[5]);
    int len=std::max(1,int(std::round(n*desired)));double step=double(len)/n;
    auto x=fixture(len,ch);xg::OfflinePool::global().setConcurrencyLimit(slots);PCM y;xg::SincTable tab;
    for(int r=-1;r<reps;r++){
        auto t=Clock::now();tab=xg::prepareSincTable(step);
        double prep=std::chrono::duration<double,std::milli>(Clock::now()-t).count();t=Clock::now();
        y=render(x,step,n,tab);double rend=std::chrono::duration<double,std::milli>(Clock::now()-t).count();
        if(!finite(y))return 7;
        if(r>=0)std::cout<<std::setprecision(17)<<step<<","<<ch<<","<<n<<","<<slots<<","<<r<<","<<std::setprecision(10)<<prep<<","<<rend<<","<<prep+rend<<","<<tab.span<<"\n";
    }
    // Hash the full double table as well as float32 output, no rounding to decimal.
    std::ofstream out(argv[6],std::ios::binary);
    out.write(reinterpret_cast<char*>(tab.tab.data()),tab.tab.size()*sizeof(double));
    for(auto&c:y)out.write(reinterpret_cast<char*>(c.data()),c.size()*sizeof(float));
    return out?0:8;
}
