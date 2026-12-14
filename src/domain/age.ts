export function parseYmd(s: string): { y: number; m: number; d: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return { y, m: mo, d };
}

/** その年の 12 月 31 日時点の年齢。誕生日の前日に年をとるため、1 月 1 日生まれは 1 歳上になる */
export function ageAtYearEnd(birthDate: string, year: number): number | null {
  const p = parseYmd(birthDate);
  if (!p) return null;
  return year - p.y + (p.m === 1 && p.d === 1 ? 1 : 0);
}

export type EraCode = 'M' | 'T' | 'S' | 'H' | 'R';

const ERAS: { code: EraCode; name: string; start: string }[] = [
  { code: 'R', name: '令和', start: '2019-05-01' },
  { code: 'H', name: '平成', start: '1989-01-08' },
  { code: 'S', name: '昭和', start: '1926-12-25' },
  { code: 'T', name: '大正', start: '1912-07-30' },
  { code: 'M', name: '明治', start: '1868-01-25' },
];

export function toWareki(
  date: string,
): { era: EraCode; eraName: string; year: number; month: number; day: number } | null {
  const p = parseYmd(date);
  if (!p) return null;
  for (const e of ERAS) {
    if (date >= e.start) {
      return { era: e.code, eraName: e.name, year: p.y - Number(e.start.slice(0, 4)) + 1, month: p.m, day: p.d };
    }
  }
  return null;
}
