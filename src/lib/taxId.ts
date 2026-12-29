/**
 * 統一編號（Taiwan Business Administration Number / UBN）驗證。
 *
 * 規則（財政部）：
 *  - 8 位數字，邏輯乘數 1,2,1,2,1,2,4,1。
 *  - 各位數字乘以乘數後，將乘積的十位數與個位數相加，再全部加總為 Z。
 *  - 新制（2023-04 起適用）：Z 可被 5 整除即為有效。
 *  - 舊制：Z 可被 10 整除。
 *  - 第 7 位為 7 時，7×4=28 → 2+8=10，此 10 可視為 1 或 0，任一符合即有效。
 */

const WEIGHTS = [1, 2, 1, 2, 1, 2, 4, 1] as const;

export interface TaxIdResult {
  input: string;
  valid: boolean;
  /** 是否符合舊制（可被 10 整除）。新制有效但舊制無效的號碼，部分舊系統可能拒絕。 */
  validLegacy: boolean;
  reason?: string;
}

function checksum(digits: number[], divisor: 5 | 10): boolean {
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const p = digits[i]! * WEIGHTS[i]!;
    sum += Math.floor(p / 10) + (p % 10);
  }
  if (sum % divisor === 0) return true;
  // 第 7 位為 7：乘積位數和 10 可改計為 1（等同 sum - 9）
  return digits[6] === 7 && (sum - 9) % divisor === 0;
}

export function validateTaxId(raw: string): TaxIdResult {
  const input = String(raw ?? '').trim();
  if (!/^\d{8}$/.test(input)) {
    return { input, valid: false, validLegacy: false, reason: 'must_be_8_digits' };
  }
  const digits = [...input].map(Number);
  const valid = checksum(digits, 5);
  const validLegacy = checksum(digits, 10);
  return valid
    ? { input, valid, validLegacy }
    : { input, valid, validLegacy, reason: 'checksum_mismatch' };
}
