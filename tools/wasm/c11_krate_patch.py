#!/usr/bin/env python3
"""KERNEL-KRATE-01: reproducible patch of the embedded C11 kernel (src/audio/entrophon/01_wasm_asset.js).

The October C11 kernel (wave/gradient voice, record type 3) exists only as a binary; its C source is not in any branch
(the September genesis-kernel in origin/reference/ts-400.2 predates the wave voice). Profiling showed that the biquad
coefficient function (func 45: two interpolated sin/cos table reads + five double divisions) is called for EVERY sample of
every sweeping filter by the filter tick (func 46). A legacy Wave Starter sound (gradient voice: exciter, jawari, two vowel
formants, shine) spends ~half of its render time there.

The patch gates that call to every 4th frame (k-rate 12 kHz at 48 kHz). The sweep value itself still advances per sample and
voice setup still computes the initial coefficients. Measured over all 15 legacy sounds: ~45 % less kernel time per note,
difference to the original >= 62 dB SNR (max 0.2 % of peak). Entrophon records do not use this path: bit-identical.

Usage:  npm ci --prefix tools/wasm && python3 tools/wasm/c11_krate_patch.py [--check]
"""
import base64, hashlib, os, re, subprocess, sys, tempfile

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
ASSET = os.path.join(ROOT, 'src/audio/entrophon/01_wasm_asset.js')
BIN = os.path.join(ROOT, 'tools/wasm/node_modules/.bin')
ORIGINAL = 'be354e3eaaa519c3aad2fecd80bd772a0f5e8fd40d539c653e2eb10af8b73a68'
PATCHED = 'b5e8f6d731071b0eb2cf4250f863a381ba1fe9bb0066fd8e4c8edcea600cfebf'
KRATE = 4

def wabt(tool, *args):
    exe = os.path.join(BIN, tool)
    if not os.path.exists(exe):
        sys.exit(f'{tool} missing: run  npm ci --prefix tools/wasm')
    subprocess.run([exe, *args], check=True)

def patch_wat(wat):
    w = wat.split('\n')
    i = next(k for k, l in enumerate(w) if l.startswith('  (func (;46;)'))
    j = next(k for k in range(i, len(w)) if w[k].startswith('  (func (;47;)'))
    seg = w[i:j]
    if seg[1].strip() != '(local i32 i32 i32 i32 f64 f64 f64)':
        sys.exit('unexpected func 46 locals')
    tail = ['      local.get 0', '      local.get 9', '      local.get 3', '      call 45', '    end']
    pos = [k for k in range(len(seg) - 5) if seg[k:k + 5] == tail]
    if len(pos) != 1:
        sys.exit('unexpected func 46 body')
    k = pos[0]
    seg[k:k + 4] = ['      local.get 11', f'      i32.const {KRATE - 1}', '      i32.and', '      i32.eqz', '      if',
                    '        local.get 0', '        local.get 9', '        local.get 3', '        call 45', '      end']
    seg[1] = '    (local i32 i32 i32 i32 f64 f64 f64 i32)'
    seg.insert(2, '    local.get 2\n    local.set 11')  # frame index of the tick, before the body reuses param 2
    w[i:j] = seg
    return '\n'.join(w)

def main():
    src = open(ASSET).read()
    m = re.match(r'const jMe="([A-Za-z0-9+/=]+)";', src)
    if not m:
        sys.exit('asset format changed')
    wasm = base64.b64decode(m.group(1))
    sha = hashlib.sha256(wasm).hexdigest()
    if sha == PATCHED:
        print('C11 kernel already k-rate patched', sha)
        return
    if sha != ORIGINAL:
        sys.exit(f'unknown kernel binary {sha}')
    if '--check' in sys.argv:
        sys.exit('kernel is the unpatched original')
    with tempfile.TemporaryDirectory() as d:
        a, t, b = (os.path.join(d, n) for n in ('in.wasm', 'in.wat', 'out.wasm'))
        open(a, 'wb').write(wasm)
        wabt('wasm2wat', a, '-o', t)
        wabt('wat2wasm', t, '-o', b)
        if open(b, 'rb').read() != wasm:
            sys.exit('wabt round trip is not byte-identical; refusing to patch')
        patched = patch_wat(open(t).read())
        open(t, 'w').write(patched)
        wabt('wat2wasm', t, '-o', b)
        out = open(b, 'rb').read()
    print('patched kernel', hashlib.sha256(out).hexdigest(), len(out), 'bytes')
    open(ASSET, 'w').write(src[:m.start(1)] + base64.b64encode(out).decode() + src[m.end(1):])

if __name__ == '__main__':
    main()
