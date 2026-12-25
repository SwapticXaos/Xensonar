/** Normalized autocorrelation on contiguous, locally averaged PCM. Searches
 * periodicity, so the fundamental need not be the strongest spectral peak. */
export function estimateDonorFundamental(samples: Float32Array, sampleRate: number): { hz: number; confidence: number } {
  const stride = Math.max(1, Math.floor(sampleRate / 12000));
  const size = Math.floor(samples.length / stride);
  const pcm = new Float64Array(size);
  let mean = 0;
  for (let i = 0; i < size; i++) {
    for (let j = 0; j < stride; j++) pcm[i] += samples[i * stride + j] / stride;
    mean += pcm[i];
  }
  mean /= Math.max(1, size);
  for (let i = 0; i < size; i++) pcm[i] -= mean;
  const rate = sampleRate / stride;
  const lo = Math.max(2, Math.floor(rate / 2200));
  const hi = Math.min(Math.floor(size / 2), Math.ceil(rate / 45));
  const corr = new Float64Array(hi + 2);
  for (let lag = lo - 1; lag <= hi + 1; lag++) {
    let cross = 0, energy = 0;
    for (let i = 0; i < size - lag; i++) {
      cross += pcm[i] * pcm[i + lag];
      energy += pcm[i] ** 2 + pcm[i + lag] ** 2;
    }
    corr[lag] = energy > 1e-12 ? 2 * cross / energy : 0;
  }
  const peaks: number[] = [];
  for (let i = lo; i <= hi; i++) if (corr[i] > corr[i - 1] && corr[i] >= corr[i + 1]) peaks.push(i);
  const maximum = peaks.reduce((v, i) => Math.max(v, corr[i]), 0);
  if (maximum < 0.72) return { hz: 0, confidence: maximum };
  // Near-equal later autocorrelation peaks often represent subharmonics in
  // noisy voices. Prefer the shortest credible period, allowing a small
  // confidence margin instead of switching octaves on tiny noise fluctuations.
  const peak = peaks.find(i => corr[i] >= Math.max(0.72, maximum * 0.96))!;
  const delta = Math.max(-0.5, Math.min(0.5, 0.5 * (corr[peak - 1] - corr[peak + 1]) / (corr[peak - 1] - 2 * corr[peak] + corr[peak + 1] || 1)));
  return { hz: rate / (peak + delta), confidence: corr[peak] };
}
