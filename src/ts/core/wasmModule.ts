/** Base64 → WebAssembly module, or null where the browser does not take it (no WebAssembly, no SIMD): the caller then runs its loops in
    JavaScript. Refers to nothing outside itself, because its text also goes into AudioWorklets, which know no atob(). */
export function wasmFromText(text: string): WebAssembly.Module | null {
  try {
    const signs = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const bytes = new Uint8Array((text.length * 3) / 4 - (text.endsWith('==') ? 2 : text.endsWith('=') ? 1 : 0));
    for (let i = 0, at = 0; i < text.length; i += 4) {
      let n = 0;
      for (let k = 0; k < 4; k++) n = n * 64 + Math.max(0, signs.indexOf(text[i + k]));
      for (let k = 2; k >= 0 && at < bytes.length; k--) bytes[at++] = (n >> (8 * k)) & 255;
    }
    return new WebAssembly.Module(bytes);
  } catch { return null; }
}
