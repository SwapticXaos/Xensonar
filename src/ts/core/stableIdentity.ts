/* Deterministic text identities for caches and stored render keys (original: carrierIntegralStableIdentity.ts).
   Saved keys depend on every detail here: do not change the separators, the key order or the rounding. */

/** JSON with sorted object keys, so equal values give equal text. */
export function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`)
    .join(',')}}`;
}

export function fnv1aHash36(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function djb31Hash36(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

/** Three decimals; NaN stays NaN (unlike `round3` in numeric.ts, which returns 0 and rounds through toFixed). */
export function roundIdentity3(value: number): number {
  return Math.round(value * 1e3) / 1e3;
}

export function formatFixed4(value: number | null | undefined): string {
  return Number(value || 0).toFixed(4);
}
