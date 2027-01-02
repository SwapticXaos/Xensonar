#!/usr/bin/env bash
# AETHER-SIMD-01: compile native/dsp/schwebwerk_simd.cpp to wasm32 (SIMD128, freestanding) and embed it as base64 into
# src/ts/schwebwerk/simd.ts between the AETHER-WASM markers. Needs clang with the wasm32 target and wasm-ld.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
TMPDIR="$(mktemp -d)"
trap 'rm -rf "$TMPDIR"' EXIT
OUT="$TMPDIR/schwebwerk.wasm"
CLANGXX="${CLANGXX:-clang++}"
LD_ARGS=()
if [[ -n "${WASM_LD:-}" ]]; then
  LD_ARGS+=("--ld-path=${WASM_LD}")
fi
"$CLANGXX" --target=wasm32 -std=c++17 -O3 -ffp-contract=off -msimd128 -nostdlib -fno-exceptions -fno-rtti \
  "${LD_ARGS[@]}" -Wl,--no-entry -Wl,--export-memory -Wl,--strip-all -Wl,-z,stack-size=4096 -o "$OUT" "$ROOT/native/dsp/schwebwerk_simd.cpp"
python3 - "$OUT" "$ROOT/src/ts/schwebwerk/simd.ts" <<'PY'
import base64,hashlib,re,sys
wasm=open(sys.argv[1],'rb').read();path=sys.argv[2];src=open(path,encoding='utf8').read()
new="/*AETHER-WASM-BEGIN sha256:%s bytes:%d*/'%s'/*AETHER-WASM-END*/"%(hashlib.sha256(wasm).hexdigest(),len(wasm),base64.b64encode(wasm).decode())
out,n=re.subn(r"/\*AETHER-WASM-BEGIN[^*]*\*/'[^']*'/\*AETHER-WASM-END\*/",lambda m:new,src)
if n!=1:sys.exit('marker not found exactly once in '+path)
open(path,'w',encoding='utf8').write(out);print('embedded schwebwerk.wasm',len(wasm),'bytes')
PY
