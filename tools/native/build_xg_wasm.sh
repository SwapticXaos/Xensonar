#!/usr/bin/env bash
# CORE-ABI-01 / WASM-01: Compile the unified C++20 XenSonar core (libxg + xg_c_api + xg_wasm_bridge)
# into a standalone wasm32 module using Emscripten (em++).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT_DIR="${1:-$ROOT/dist/wasm}"
mkdir -p "$OUT_DIR"

if ! command -v em++ >/dev/null 2>&1; then
  echo "error: em++ (Emscripten) not found in PATH. Install emsdk to build xensonar_core.wasm." >&2
  exit 1
fi

SRCS=(
  "$ROOT/native/graph/xg_param.cpp"
  "$ROOT/native/graph/xg_graph.cpp"
  "$ROOT/native/graph/xg_sources.cpp"
  "$ROOT/native/graph/xg_filters.cpp"
  "$ROOT/native/graph/xg_buffer.cpp"
  "$ROOT/native/graph/xg_dynamics.cpp"
  "$ROOT/native/graph/xg_engine.cpp"
  "$ROOT/native/graph/xg_worklet.cpp"
  "$ROOT/native/graph/xg_native_worklets.cpp"
  "$ROOT/native/graph/xg_native_myzel.cpp"
  "$ROOT/native/graph/xg_native_psylab.cpp"
  "$ROOT/native/graph/xg_native_capture.cpp"
  "$ROOT/native/graph/xg_stretch.cpp"
  "$ROOT/native/graph/xg_morph.cpp"
  "$ROOT/native/graph/xg_extract.cpp"
  "$ROOT/native/graph/xg_timbre.cpp"
  "$ROOT/native/graph/xg_spectrogram.cpp"
  "$ROOT/native/graph/xg_c_api.cpp"
  "$ROOT/native/graph/xg_wasm_bridge.cpp"
)

EXPORTS='["_xg_api_version","_xg_engine_capabilities","_xg_native_worklet_count","_xg_native_worklet_name","_xg_psylab_param_count","_xg_psylab_param_info","_xg_psylab_create","_xg_psylab_destroy","_xg_psylab_reset","_xg_psylab_set_param","_xg_psylab_get_param","_xg_psylab_note_on_hz","_xg_psylab_note_off","_xg_psylab_note_bend_hz","_xg_psylab_all_notes_off","_xg_psylab_set_resonators_hz","_xg_psylab_process_stereo","_xg_psylab_state_byte_size","_xg_psylab_save_state","_xg_psylab_load_state","_xg_myzel_param_count","_xg_myzel_param_info","_xg_myzel_organ_kind_count","_xg_myzel_organ_kind_name","_xg_myzel_create","_xg_myzel_destroy","_xg_myzel_reset","_xg_myzel_set_param","_xg_myzel_get_param","_xg_myzel_set_stage","_xg_myzel_note_on_hz","_xg_myzel_note_bend_hz","_xg_myzel_note_off","_xg_myzel_process_stereo","_xg_myzel_state_byte_size","_xg_myzel_save_state","_xg_myzel_load_state","_xg_dsp_morph_xmrp_v1","_xg_dsp_spectrogram_xspc_v1","_xg_pcm_buffer_free","_xg_u8_buffer_free","_xg_wasm_alloc","_xg_wasm_free","_xg_wasm_stretch_flat"]'

em++ -std=c++20 -O2 -fno-fast-math -ffp-contract=off -msimd128 \
  -DXG_HAVE_JSC=0 \
  -I"$ROOT/native/graph" \
  "${SRCS[@]}" \
  -s STANDALONE_WASM=0 \
  -s MODULARIZE=1 \
  -s EXPORT_NAME=createXenSonarCoreWasm \
  -s ALLOW_MEMORY_GROWTH=1 \
  -s INITIAL_MEMORY=33554432 \
  -s EXPORTED_FUNCTIONS="$EXPORTS" \
  -o "$OUT_DIR/xensonar_core.mjs"

echo "Built $OUT_DIR/xensonar_core.mjs + xensonar_core.wasm"
