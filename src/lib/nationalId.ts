/**
 * 中華民國國民身分證統一編號、居留證統一證號（新式 / 舊式）格式與檢查碼驗證。
 *
 * 格式：
 *  - 身分證：      [A-Z][12]\d{8}      第 2 碼 1=男、2=女
 *  - 新式居留證：  [A-Z][89]\d{8}      第 2 碼 8=男、9=女（2021 起）
 *  - 舊式居留證：  [A-Z][A-D]\d{8}     第 2 碼為英文字母
 *
 * 檢查碼：首字母轉為兩位數 (xy)，計算 x*1 + y*9 + Σ(d_i * w_i) + 檢查碼，
 * 權重 w = 8,7,6,5,4,3,2,1；總和可被 10 整除即有效。
 * 舊式居留證的第 2 碼字母取其對應數字的個位數。
 *
 * 注意：本服務僅驗證格式與檢查碼，不代表該號碼實際存在，也不會記錄任何輸入。
 */

const LETTER_CODES: Record<string, number> = {
  A: 10, B: 11, C: 12, D: 13, E: 14, F: 15, G: 16, H: 17, I: 34, J: 18,
  K: 19, L: 20, M: 21, N: 22, O: 35, P: 23, Q: 24, R: 25, S: 26, T: 27,
  U: 28, V: 29, W: 32, X: 30, Y: 31, Z: 33,
};

const REGIONS: Record<string, string> = {
  A: '臺北市', B: '臺中市', C: '基隆市', D: '臺南市', E: '高雄市', F: '新北市',
  G: '宜蘭縣', H: '桃園市', I: '嘉義市', J: '新竹縣', K: '苗栗縣', L: '臺中縣',
  M: '南投縣', N: '彰化縣', O: '新竹市', P: '雲林縣', Q: '嘉義縣', R: '臺南縣',
  S: '高雄縣', T: '屏東縣', U: '花蓮縣', V: '臺東縣', W: '金門縣', X: '澎湖縣',
  Y: '陽明山管理局', Z: '連江縣',
};

export type IdType = 'national_id' | 'resident_certificate_new' | 'resident_certificate_old';

export interface NationalIdResult {
  input: string;
  valid: boolean;
  type?: IdType;
  gender?: 'male' | 'female';
  /** 首字母對應的初次登記地區（歷史行政區名稱） */
  region?: string;
  reason?: string;
}

export function validateNationalId(raw: string): NationalIdResult {
  const input = String(raw ?? '').trim().toUpperCase();
  const m = /^([A-Z])([A-Z0-9])(\d{8})$/.exec(input);
  if (!m) return { input, valid: false, reason: 'invalid_format' };
  const [, first, second, rest] = m as unknown as [string, string, string, string];

  let type: IdType;
  let gender: 'male' | 'female' | undefined;
  let secondValue: number;

  if (second === '1' || second === '2') {
    type = 'national_id';
    gender = second === '1' ? 'male' : 'female';
    secondValue = Number(second);
  } else if (second === '8' || second === '9') {
    type = 'resident_certificate_new';
    gender = second === '8' ? 'male' : 'female';
    secondValue = Number(second);
  } else if (/^[A-D]$/.test(second)) {
    type = 'resident_certificate_old';
    // 舊式居留證：A、C 為男性，B、D 為女性
    gender = second === 'A' || second === 'C' ? 'male' : 'female';
    secondValue = LETTER_CODES[second]! % 10;
  } else {
    return { input, valid: false, reason: 'invalid_second_character' };
  }

  const code = LETTER_CODES[first]!;
  let sum = Math.floor(code / 10) * 1 + (code % 10) * 9;
  const body = [secondValue, ...[...rest].map(Number)]; // 9 個數字：第 2 碼 + 後 8 碼
  const weights = [8, 7, 6, 5, 4, 3, 2, 1, 1];
  for (let i = 0; i < 9; i++) sum += body[i]! * weights[i]!;

  const base = { input, type, gender, region: REGIONS[first] };
  return sum % 10 === 0
    ? { ...base, valid: true }
    : { ...base, valid: false, reason: 'checksum_mismatch' };
}
