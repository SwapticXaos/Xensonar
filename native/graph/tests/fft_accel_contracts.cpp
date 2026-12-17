// XG-FFT-ACCEL-01 — scalar/SSE2/AVX agreement, unaligned data, inverse and concurrent shared plan.
#ifdef NDEBUG
#undef NDEBUG
#endif
#include "../xg_fft.h"
#include <algorithm>
#include <cassert>
#include <cmath>
#include <cstring>
#include <iostream>
#include <random>
#include <thread>
#include <vector>

namespace {
using xg::FftBackend;
using xg::FftPlan;

void checkOne (const FftPlan& plan, unsigned seed)
{
    const int n = plan.n;
    std::mt19937 gen(seed);
    std::uniform_real_distribution<double> rng(-1.0,1.0);
    // Offset by one double: no assumed SIMD alignment; sentinel at both ends.
    std::vector<double> re(n+2,123.0), im(n+2,456.0);
    for(int j=1;j<=n;++j){re[j]=rng(gen);im[j]=rng(gen);}
    auto refRe=re, refIm=im, origRe=re, origIm=im;
    plan.forwardReference(refRe.data()+1,refIm.data()+1);
    plan.forward(re.data()+1,im.data()+1);
    assert(re.front()==123.0 && re.back()==123.0 && im.front()==456.0 && im.back()==456.0);
    // Fixed butterfly order with separate multiplications and additions.
    // On the same build the reference and the selected backend must agree.
    assert(std::memcmp(re.data()+1,refRe.data()+1,sizeof(double)*n)==0);
    assert(std::memcmp(im.data()+1,refIm.data()+1,sizeof(double)*n)==0);
    for(int j=1;j<=n;++j)im[j]=-im[j];
    plan.forward(re.data()+1,im.data()+1);
    double error=0, energy=0;
    for(int j=1;j<=n;++j){
        assert(std::isfinite(re[j]) && std::isfinite(im[j]));
        const double dr=re[j]/n-origRe[j],di=-im[j]/n-origIm[j];
        error+=dr*dr+di*di;energy+=origRe[j]*origRe[j]+origIm[j]*origIm[j];
    }
    assert(std::sqrt(error/energy)<1e-12);
}
}
int main()
{
    for(int n : {-1,0,1,3,100})assert(!FftPlan(n).valid());
    for (auto backend : {FftBackend::Reference,FftBackend::SSE2,FftBackend::AVX,FftBackend::Auto})
    {
        for(int n=2;n<=131072;n*=2)
        {
            FftPlan p(n,backend);
            assert(p.valid() && p.n==n);
            if(!FftPlan::supportsBackend(backend))assert(p.backend()==FftBackend::Reference);
            checkOne(p,123456u+n);
            // Verify exact bit-reversal construction against the original algorithm.
            for(int j=0;j<n;++j){
                int r=0;for(int b=0;b<p.log2n;++b)r|=((j>>b)&1)<<(p.log2n-1-b);
                assert(p.rev[static_cast<size_t>(j)]==r);
            }
        }
        const FftPlan shared(8192,backend);
        std::vector<std::thread> threads;
        for(unsigned j=0;j<4;++j)
            threads.emplace_back([&shared,j]{for(unsigned k=0;k<8;++k)checkOne(shared,j*100+k);});
        for(auto& t:threads)t.join();
        FftPlan copy=shared;
        checkOne(copy,42);
        FftPlan moved=std::move(copy);
        checkOne(moved,43);
    }
    // Impulse, zeros and DC: normalisation and transform direction unchanged.
    for(int n : {2,4,8,1024,8192}){
        FftPlan p(n);std::vector<double> r(n,0),i(n,0);
        r[0]=1;p.forward(r.data(),i.data());
        assert(std::all_of(r.begin(),r.end(),[](double x){return x==1;}));
        assert(std::all_of(i.begin(),i.end(),[](double x){return x==0;}));
        std::fill(r.begin(),r.end(),1);std::fill(i.begin(),i.end(),0);p.forward(r.data(),i.data());
        assert(r[0]==n && std::all_of(r.begin()+1,r.end(),[](double x){return x==0;}));
        assert(std::all_of(i.begin(),i.end(),[](double x){return x==0;}));
    }
    const FftPlan p(1024);
    std::cout<<"FFT backend contracts passed; selected="<<static_cast<int>(p.backend())<<"\n";
}
