#!/usr/bin/env bash
# NATIVE-PATH-01 PoC: the same FFT as freestanding C++ -> wasm32 (SIMD128, no libc, no Emscripten) and as native x86-64.
set -euo pipefail
cd "$(dirname "$0")"
clang++ --target=wasm32 -O3 -msimd128 -nostdlib -fno-exceptions -fno-rtti -Wl,--no-entry -Wl,--export-dynamic -o fft.wasm fft.cpp
g++ -O3 -march=native -ffast-math -o fftnative fftnative.cpp
echo "== WASM vs JS ==";node fftbench.cjs fft.wasm
echo "== native ==";./fftnative
echo "== Spectral Paint core (JS, 10 s stereo pitch shift) ==";node spaint_bench.cjs
