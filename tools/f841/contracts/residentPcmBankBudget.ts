export const RESIDENT_PCM_BANK_BUDGET_BYTES = 32 * 1024 * 1024;
let bytes = 0;
export const readResidentPcmBankBudget = () => ({ bytes, limit: RESIDENT_PCM_BANK_BUDGET_BYTES });
export function reserveResidentPcmBank(cost: number) {
  if (!Number.isSafeInteger(cost) || cost < 1 || bytes + cost > RESIDENT_PCM_BANK_BUDGET_BYTES) return null;
  bytes += cost;
  let held = true;
  return { release() { if (held) { held = false; bytes -= cost; } } };
}
