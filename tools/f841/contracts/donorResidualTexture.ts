/** Cold, deterministic stochastic resynthesis from measured amplitude density.
 * Fresh random-phase grains overlap continuously. No donor recording, original
 * pitch, speech phrase or sample loop is played back. Each voice owns its seed. */
export function createDonorResidualTexture(sampleRate: number, voiceIndex: number) {
  const size = Math.min(4096, Math.max(512, 2 ** Math.ceil(Math.log2(sampleRate * .04))));
  const hop = size / 2;
  let seed = (0x71b3ac9 ^ Math.imul(voiceIndex + 1, 0x9e3779b9)) >>> 0;
  const random = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const positions = Float64Array.from({ length: size / 2 + 1 }, (_, k) =>
    Math.log(Math.max(40, k * sampleRate / size) / 40) / Math.log(sampleRate * .48 / 40));
  function grain(a: readonly number[], b: readonly number[], mix: number) {
    const re = new Float64Array(size), im = new Float64Array(size);
    const read = (values: readonly number[], p: number) => {
      const x = Math.max(0, Math.min(values.length - 1, p * values.length - .5));
      const i = Math.floor(x), f = x - i;
      return (values[i] ?? 0) * (1 - f) + (values[Math.min(values.length - 1, i + 1)] ?? 0) * f;
    };
    for (let k = 1; k < size / 2; k++) {
      const amplitude = (read(a, positions[k]) * (1 - mix) + read(b, positions[k]) * mix) *
        Math.max(0, Math.min(1, (sampleRate * .48 - k * sampleRate / size) / (sampleRate * .025)));
      const phase = random() * 2 * Math.PI;
      re[k] = amplitude * Math.cos(phase); im[k] = amplitude * Math.sin(phase);
      re[size - k] = re[k]; im[size - k] = -im[k];
    }
    // In-place inverse radix-2 FFT. Only used once per grain in cold rendering.
    for (let i = 1, j = 0; i < size; i++) {
      let bit = size >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
    }
    for (let length = 2; length <= size; length *= 2) {
      const angle = 2 * Math.PI / length, wc = Math.cos(angle), ws = Math.sin(angle);
      for (let start = 0; start < size; start += length) {
        let c = 1, s = 0;
        for (let k = 0; k < length / 2; k++) {
          const u = start + k, v = u + length / 2;
          const vr = re[v] * c - im[v] * s, vi = re[v] * s + im[v] * c;
          re[v] = re[u] - vr; im[v] = im[u] - vi; re[u] += vr; im[u] += vi;
          const nextC = c * wc - s * ws; s = s * wc + c * ws; c = nextC;
        }
      }
    }
    let power = 0;
    for (let i = 0; i < size; i++) power += re[i] * re[i];
    const scale = Math.sqrt(power / size) || 1;
    return Float32Array.from(re, v => v / scale);
  }
  let previous: Float32Array | null = null, current: Float32Array | null = null, position = 0;
  return {
    reset() { previous = current = null; position = 0; },
    read(a: readonly number[], b: readonly number[], mix: number) {
      if (!previous) previous = grain(a, b, mix);
      if (!current) current = grain(a, b, mix);
      const angle = Math.PI * .5 * position / hop;
      const value = previous[position + hop] * Math.cos(angle) + current[position] * Math.sin(angle);
      if (++position >= hop) { previous = current; current = null; position = 0; }
      return value;
    },
  };
}
