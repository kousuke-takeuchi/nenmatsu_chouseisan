import { parseYmd } from '../domain/age';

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
