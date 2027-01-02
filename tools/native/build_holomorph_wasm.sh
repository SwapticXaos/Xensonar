#!/usr/bin/env bash
# HOLO-SIMD-01: compile native/dsp/holomorph_simd.cpp to wasm32 (SIMD128, freestanding) and embed it as base64 into
# src/holomorph/02b_simd.js between the HOLO-WASM markers. Needs clang with the wasm32 target and wasm-ld.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMPDIR="$(mktemp -d)"
trap 'rm -rf "$TMPDIR"' EXIT
OUT="$TMPDIR/holomorph.wasm"
CLANGXX="${CLANGXX:-clang++}"
LD_ARGS=()
if [[ -n "${WASM_LD:-}" ]]; then
  LD_ARGS+=("--ld-path=${WASM_LD}")
fi
"$CLANGXX" --target=wasm32 -std=c++17 -O3 -ffp-contract=off -msimd128 -nostdlib -fno-exceptions -fno-rtti \
  "${LD_ARGS[@]}" -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all -Wl,-z,stack-size=4096 -o "$OUT" "$ROOT/native/dsp/holomorph_simd.cpp"
python3 - "$OUT" "$ROOT/src/holomorph/02b_simd.js" <<'PY'
import base64,hashlib,re,sys
wasm=open(sys.argv[1],'rb').read();path=sys.argv[2];src=open(path,encoding='utf8').read()
new="/*HOLO-WASM-BEGIN sha256:%s bytes:%d*/'%s'/*HOLO-WASM-END*/"%(hashlib.sha256(wasm).hexdigest(),len(wasm),base64.b64encode(wasm).decode())
out,n=re.subn(r"/\*HOLO-WASM-BEGIN[^*]*\*/'[^']*'/\*HOLO-WASM-END\*/",lambda m:new,src)
if n!=1:sys.exit('marker not found exactly once in '+path)
open(path,'w',encoding='utf8').write(out);print('embedded holomorph.wasm',len(wasm),'bytes')
PY
