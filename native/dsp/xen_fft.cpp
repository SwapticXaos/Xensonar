// NATIVE-PATH-01 · Xensonar shared FFT kernel (C++). One source for the browser (wasm32 + SIMD128, freestanding,
// no libc / no Emscripten) and for a later native build. Stockham autosort radix-2, in-place from the caller's view.
// Two precisions: every caller keeps its own number type (Float32Array -> f32 kernel, Float64Array -> f64 kernel).
// Convention identical to __XenFFT.fft: forward uses e^{-i2πkn/N}; inverse uses e^{+i...} and, with `scale`,
// multiplies by 1/N (the JS wrapper passes the factor).
#include <stdint.h>
#if defined(__wasm_simd128__)
#include <wasm_simd128.h>
#endif

namespace {
constexpr int MAXN = 1 << 16;               // larger transforms fall back to the JS FFT
constexpr int MAXH = MAXN / 2;

template <typename T> struct Store {
  alignas(16) static T re[MAXN], im[MAXN], tr[MAXN], ti[MAXN];
  alignas(16) static T wr[MAXH], wi[MAXH];   // e^{-i2πk/MAXN}, filled by the host (no libm here)
};
template <typename T> alignas(16) T Store<T>::re[MAXN];
template <typename T> alignas(16) T Store<T>::im[MAXN];
template <typename T> alignas(16) T Store<T>::tr[MAXN];
template <typename T> alignas(16) T Store<T>::ti[MAXN];
template <typename T> alignas(16) T Store<T>::wr[MAXH];
template <typename T> alignas(16) T Store<T>::wi[MAXH];

// Butterfly block: c = a + b, d = (a - b) * w, over m contiguous elements.
template <typename T>
inline void block(const T* ar, const T* ai, const T* br, const T* bi, T* cr, T* ci, T* dr, T* di, int m, T wr, T wi) {
  int k = 0;
#if defined(__wasm_simd128__)
  if constexpr (sizeof(T) == 4) {
    const v128_t vwr = wasm_f32x4_splat(wr), vwi = wasm_f32x4_splat(wi);
    for (; k + 4 <= m; k += 4) {
      const v128_t xr = wasm_v128_load(ar + k), xi = wasm_v128_load(ai + k), yr = wasm_v128_load(br + k), yi = wasm_v128_load(bi + k);
      wasm_v128_store(cr + k, wasm_f32x4_add(xr, yr)); wasm_v128_store(ci + k, wasm_f32x4_add(xi, yi));
      const v128_t er = wasm_f32x4_sub(xr, yr), ei = wasm_f32x4_sub(xi, yi);
      wasm_v128_store(dr + k, wasm_f32x4_sub(wasm_f32x4_mul(er, vwr), wasm_f32x4_mul(ei, vwi)));
      wasm_v128_store(di + k, wasm_f32x4_add(wasm_f32x4_mul(er, vwi), wasm_f32x4_mul(ei, vwr)));
    }
  } else {
    const v128_t vwr = wasm_f64x2_splat(wr), vwi = wasm_f64x2_splat(wi);
    for (; k + 2 <= m; k += 2) {
      const v128_t xr = wasm_v128_load(ar + k), xi = wasm_v128_load(ai + k), yr = wasm_v128_load(br + k), yi = wasm_v128_load(bi + k);
      wasm_v128_store(cr + k, wasm_f64x2_add(xr, yr)); wasm_v128_store(ci + k, wasm_f64x2_add(xi, yi));
      const v128_t er = wasm_f64x2_sub(xr, yr), ei = wasm_f64x2_sub(xi, yi);
      wasm_v128_store(dr + k, wasm_f64x2_sub(wasm_f64x2_mul(er, vwr), wasm_f64x2_mul(ei, vwi)));
      wasm_v128_store(di + k, wasm_f64x2_add(wasm_f64x2_mul(er, vwi), wasm_f64x2_mul(ei, vwr)));
    }
  }
#endif
  for (; k < m; k++) {
    const T xr = ar[k], xi = ai[k], yr = br[k], yi = bi[k];
    cr[k] = xr + yr; ci[k] = xi + yi;
    const T er = xr - yr, ei = xi - yi;
    dr[k] = er * wr - ei * wi; di[k] = er * wi + ei * wr;
  }
}

template <typename T>
void run(int n, int inverse, T scale) {
  if (n < 2 || n > MAXN || (n & (n - 1)) != 0) return;
  using S = Store<T>;
  T *xr = S::re, *xi = S::im, *yr = S::tr, *yi = S::ti;
  const int stride = MAXN / n;
  const T sg = inverse ? T(-1) : T(1);
  for (int l = n >> 1, m = 1; l >= 1; l >>= 1, m <<= 1) {
    for (int j = 0; j < l; j++) {
      const int t = j * m * stride;
      block<T>(xr + j * m, xi + j * m, xr + (j + l) * m, xi + (j + l) * m,
               yr + 2 * j * m, yi + 2 * j * m, yr + 2 * j * m + m, yi + 2 * j * m + m, m, S::wr[t], sg * S::wi[t]);
    }
    T* s = xr; xr = yr; yr = s; s = xi; xi = yi; yi = s;
  }
  if (xr != S::re || scale != T(1))
    for (int i = 0; i < n; i++) { S::re[i] = xr[i] * scale; S::im[i] = xi[i] * scale; }
}
}  // namespace

extern "C" {
__attribute__((export_name("xen_fft_maxn"))) int xen_fft_maxn() { return MAXN; }
__attribute__((export_name("xen_fft_f32_re"))) float* xen_fft_f32_re() { return Store<float>::re; }
__attribute__((export_name("xen_fft_f32_im"))) float* xen_fft_f32_im() { return Store<float>::im; }
__attribute__((export_name("xen_fft_f32_wr"))) float* xen_fft_f32_wr() { return Store<float>::wr; }
__attribute__((export_name("xen_fft_f32_wi"))) float* xen_fft_f32_wi() { return Store<float>::wi; }
__attribute__((export_name("xen_fft_f64_re"))) double* xen_fft_f64_re() { return Store<double>::re; }
__attribute__((export_name("xen_fft_f64_im"))) double* xen_fft_f64_im() { return Store<double>::im; }
__attribute__((export_name("xen_fft_f64_wr"))) double* xen_fft_f64_wr() { return Store<double>::wr; }
__attribute__((export_name("xen_fft_f64_wi"))) double* xen_fft_f64_wi() { return Store<double>::wi; }
__attribute__((export_name("xen_fft_f32"))) void xen_fft_f32(int n, int inverse, float scale) { run<float>(n, inverse, scale); }
__attribute__((export_name("xen_fft_f64"))) void xen_fft_f64(int n, int inverse, double scale) { run<double>(n, inverse, scale); }
}
