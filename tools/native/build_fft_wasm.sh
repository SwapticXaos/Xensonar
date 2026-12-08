#!/usr/bin/env bash
# NATIVE-PATH-01: compile native/dsp/xen_fft.cpp to wasm32 (SIMD128, freestanding) and embed it as base64 into
# src/audio/00_dsp_primitives.js between the XEN-FFT-WASM markers. Needs clang with the wasm32 target and wasm-ld.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$(mktemp -d)/xen_fft.wasm"
clang++ --target=wasm32 -std=c++17 -O3 -msimd128 -nostdlib -fno-exceptions -fno-rtti \
  -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all -o "$OUT" "$ROOT/native/dsp/xen_fft.cpp"
python3 - "$OUT" "$ROOT/src/audio/00_dsp_primitives.js" <<'PY'
import base64,hashlib,re,sys
wasm=open(sys.argv[1],'rb').read();path=sys.argv[2];src=open(path,encoding='utf8').read()
b64=base64.b64encode(wasm).decode();sha=hashlib.sha256(wasm).hexdigest()
new="/*XEN-FFT-WASM-BEGIN sha256:%s bytes:%d*/'%s'/*XEN-FFT-WASM-END*/"%(sha,len(wasm),b64)
out,n=re.subn(r"/\*XEN-FFT-WASM-BEGIN[^*]*\*/'[^']*'/\*XEN-FFT-WASM-END\*/",lambda m:new,src)
if n!=1:sys.exit('marker not found exactly once in '+path)
open(path,'w',encoding='utf8').write(out);print('embedded xen_fft.wasm',len(wasm),'bytes sha256',sha)
PY
