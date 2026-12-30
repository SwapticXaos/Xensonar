/** Measured log-band noise amplitudes -> a unit-RMS coloured noise source.
 * The analysis axis is 40 Hz .. Nyquist. White-noise covariance is included:
 * overlapping one-pole bands must not silently change the tone/noise balance.
 */
export function createDonorNoiseBank(sampleRate: number, bandCount: number) {
  const poles = Float64Array.from({ length: bandCount + 1 }, (_, i) =>
    1 - Math.exp(-2 * Math.PI * Math.min(sampleRate * 0.48, 40 * (sampleRate / 80) ** (i / bandCount)) / sampleRate));
  const covariance = (i: number, j: number) =>
    poles[i] * poles[j] / (3 * (poles[i] + poles[j] - poles[i] * poles[j]));
  const coefficientsFor = (amplitudes: readonly number[]) => {
    const coefficients = new Float64Array(poles.length);
    for (let band = 0; band < bandCount; band++) {
      const variance = covariance(band + 1, band + 1) + covariance(band, band) - 2 * covariance(band, band + 1);
      const gain = Math.max(0, Number.isFinite(amplitudes[band]) ? amplitudes[band] : 0) / Math.sqrt(Math.max(1e-12, variance));
      coefficients[band] -= gain; coefficients[band + 1] += gain;
    }
    let variance = 0;
    for (let i = 0; i < poles.length; i++) for (let j = 0; j < poles.length; j++) {
      variance += coefficients[i] * coefficients[j] * covariance(i, j);
    }
    if (variance > 1e-12) {
      const scale = 1 / Math.sqrt(variance);
      for (let i = 0; i < coefficients.length; i++) coefficients[i] *= scale;
    }
    return coefficients;
  };
  return { poles, coefficientsFor };
}
