#include <cmath>
#include <chrono>
#include <cstdio>
#include <vector>
static void fft(int n,float*RE,float*IM,float*TR,float*TI,const float*WR,const float*WI){
  float *xr=RE,*xi=IM,*yr=TR,*yi=TI;
  for(int l=n>>1,m=1;l>=1;l>>=1,m<<=1){
    for(int j=0;j<l;j++){const float wr=WR[j*m],wi=WI[j*m];
      const float*__restrict ar=xr+j*m,*__restrict ai=xi+j*m,*__restrict br=xr+(j+l)*m,*__restrict bi=xi+(j+l)*m;
      float*__restrict cr=yr+2*j*m,*__restrict ci=yi+2*j*m,*__restrict dr=cr+m,*__restrict di=ci+m;
      for(int k=0;k<m;k++){const float a_r=ar[k],a_i=ai[k],b_r=br[k],b_i=bi[k];cr[k]=a_r+b_r;ci[k]=a_i+b_i;
        const float d_r=a_r-b_r,d_i=a_i-b_i;dr[k]=d_r*wr-d_i*wi;di[k]=d_r*wi+d_i*wr;}}
    std::swap(xr,yr);std::swap(xi,yi);}
  if(xr!=RE)for(int i=0;i<n;i++){RE[i]=xr[i];IM[i]=xi[i];}
}
int main(){for(int N:{512,2048,8192}){std::vector<float>re(N),im(N),tr(N),ti(N),wr(N/2),wi(N/2);
  for(int k=0;k<N/2;k++){wr[k]=cos(2*M_PI*k/N);wi[k]=-sin(2*M_PI*k/N);}
  int reps=4000000/N*4;volatile float sink=0;
  auto t=std::chrono::steady_clock::now();
  for(int r=0;r<reps;r++){for(int i=0;i<N;i++){re[i]=i*.001f;im[i]=0;}fft(N,re.data(),im.data(),tr.data(),ti.data(),wr.data(),wi.data());sink+=re[1];}
  double us=std::chrono::duration<double,std::micro>(std::chrono::steady_clock::now()-t).count()/reps;
  printf("native N=%d %.1f us\n",N,us);}}
