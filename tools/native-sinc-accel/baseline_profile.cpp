#include "xg_stretch.cpp"
#include <chrono>
#include <iomanip>
#include <iostream>
using Clock=std::chrono::steady_clock;
int main(){
    for(double step:{.5,1.25,2.,4.}) for(int ch:{1,2})for(int outLen:{480,48000,172800}){
        int L=std::max(1,int(std::round(outLen*step)));
        std::vector<std::vector<float>>x(ch,std::vector<float>(L));
        for(auto&c:x)for(int i=0;i<L;i++)c[i]=float(.3*std::sin(.045*i)+.1*std::sin(.12*i));
        for(int r=-1;r<3;r++){
            auto t=Clock::now();auto tab=xg::prepareSincTable(step);
            double prep=std::chrono::duration<double,std::milli>(Clock::now()-t).count();t=Clock::now();
            std::vector<std::vector<float>>y(ch);for(int c=0;c<ch;c++)y[c]=xg::resampleSinc(x[c],step,outLen,tab,{});
            double render=std::chrono::duration<double,std::milli>(Clock::now()-t).count();
            if(y[0].size()!=size_t(outLen))return 1;
            if(r>=0)std::cout<<step<<","<<ch<<","<<outLen<<","<<r<<","<<tab.span<<","<<std::setprecision(10)<<prep<<","<<render<<"\n";
        }
    }
}
