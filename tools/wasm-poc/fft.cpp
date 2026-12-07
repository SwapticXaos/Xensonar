// Freestanding C++ -> wasm32 FFT PoC (no libc). Stockham radix-2 autosort with SIMD128 over 4 butterflies.
#include <wasm_simd128.h>
extern "C" {
static float RE[1<<16],IM[1<<16],TR[1<<16],TI[1<<16],WR[1<<15],WI[1<<15];
static int curN=0;
__attribute__((export_name("bufRe"))) float* bufRe(){return RE;}
__attribute__((export_name("bufIm"))) float* bufIm(){return IM;}
// twiddles supplied by JS (no libm in freestanding): w[k]=exp(-2πik/N), k<N/2
__attribute__((export_name("twRe"))) float* twRe(){return WR;}
__attribute__((export_name("twIm"))) float* twIm(){return WI;}
__attribute__((export_name("fft"))) void fft(int n,int inverse){
  float *xr=RE,*xi=IM,*yr=TR,*yi=TI;const float sg=inverse?-1.f:1.f;
  // Stockham: l = half-size, m = stride
  for(int l=n>>1,m=1;l>=1;l>>=1,m<<=1){
    for(int j=0;j<l;j++){
      const float wr=WR[j*m],wi=sg*WI[j*m];
      const float *ar=xr+j*m,*ai=xi+j*m,*br=xr+(j+l)*m,*bi=xi+(j+l)*m;
      float *cr=yr+2*j*m,*ci=yi+2*j*m,*dr=cr+m,*di=ci+m;
      int k=0;
      if(m>=4){const v128_t vwr=wasm_f32x4_splat(wr),vwi=wasm_f32x4_splat(wi);
        for(;k+4<=m;k+=4){v128_t a_r=wasm_v128_load(ar+k),a_i=wasm_v128_load(ai+k),b_r=wasm_v128_load(br+k),b_i=wasm_v128_load(bi+k);
          wasm_v128_store(cr+k,wasm_f32x4_add(a_r,b_r));wasm_v128_store(ci+k,wasm_f32x4_add(a_i,b_i));
          v128_t d_r=wasm_f32x4_sub(a_r,b_r),d_i=wasm_f32x4_sub(a_i,b_i);
          wasm_v128_store(dr+k,wasm_f32x4_sub(wasm_f32x4_mul(d_r,vwr),wasm_f32x4_mul(d_i,vwi)));
          wasm_v128_store(di+k,wasm_f32x4_add(wasm_f32x4_mul(d_r,vwi),wasm_f32x4_mul(d_i,vwr)));}}
      for(;k<m;k++){const float a_r=ar[k],a_i=ai[k],b_r=br[k],b_i=bi[k];cr[k]=a_r+b_r;ci[k]=a_i+b_i;
        const float d_r=a_r-b_r,d_i=a_i-b_i;dr[k]=d_r*wr-d_i*wi;di[k]=d_r*wi+d_i*wr;}
    }
    float*t=xr;xr=yr;yr=t;t=xi;xi=yi;yi=t;
  }
  if(xr!=RE){for(int i=0;i<n;i++){RE[i]=xr[i];IM[i]=xi[i];}}
}
}
