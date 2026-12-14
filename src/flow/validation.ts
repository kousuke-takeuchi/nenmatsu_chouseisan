import { parseYmd } from '../domain/age';
import { R8 } from '../domain/rules/r8';

/** 個人番号のチェックデジット検査 (行政手続における特定の個人を識別するための番号の利用等に関する法律施行令の算式) */
export function isValidMyNumber(s: string): boolean {
  if (!/^\d{12}$/.test(s)) return false;
  const d = [...s].map(Number);
  let sum = 0;
  for (let n = 1; n <= 11; n++) {
    const p = d[11 - n]!;
    const q = n <= 6 ? n + 1 : n - 5;
    sum += p * q;
  }
  const r = sum % 11;
  return (r <= 1 ? 0 : 11 - r) === d[11];
}

export function isValidDate(s: string): boolean {
  return parseYmd(s) !== null;
}

/** 生年月日として受け付ける範囲。上限は対象の年の 12 月 31 日 (それより後は未来の日付で、年齢が負になる) */
export const BIRTH_DATE_MIN = '1900-01-01';
export const BIRTH_DATE_MAX = `${R8.taxYear}-12-31`;

/** 生年月日の検査。問題が無ければ null、あれば画面に出す文言 */
export function birthDateError(s: string, who: string): string | null {
  if (!isValidDate(s)) return `${who}の生年月日を入力してください`;
  if (s < BIRTH_DATE_MIN || s > BIRTH_DATE_MAX) {
    return `${who}の生年月日が範囲外です (1900年1月1日から${R8.taxYear}年12月31日までの日付を入れてください)`;
  }
  return null;
}
