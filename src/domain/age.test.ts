import { describe, it, expect } from 'vitest';
import { parseYmd, ageAtYearEnd, toWareki } from './age';

describe('parseYmd', () => {
  it('正しい日付を分解する', () => {
    expect(parseYmd('2004-01-02')).toEqual({ y: 2004, m: 1, d: 2 });
  });
  it('存在しない日付と形式違いは null', () => {
    expect(parseYmd('2026-02-30')).toBeNull();
    expect(parseYmd('2026/01/01')).toBeNull();
    expect(parseYmd('')).toBeNull();
  });
});

describe('ageAtYearEnd (令和8年 = 2026)', () => {
  it.each([
    ['2011-01-01', 16], // 平成23年1月1日以前 → 16歳以上
    ['2011-01-02', 15],
    ['2008-01-01', 19], // 特定扶養の下限
    ['2008-01-02', 18],
    ['2004-01-02', 22], // 特定扶養の上限、23歳未満
    ['2004-01-01', 23],
    ['1957-01-01', 70], // 昭和32年1月1日以前 → 70歳以上
    ['1957-01-02', 69],
  ])('%s 生まれは %i 歳', (birth, age) => {
    expect(ageAtYearEnd(birth, 2026)).toBe(age);
  });
  it('不正な日付は null', () => {
    expect(ageAtYearEnd('', 2026)).toBeNull();
  });
});

describe('toWareki', () => {
  it.each([
    ['2004-01-02', 'H', '平成', 16],
    ['1989-01-07', 'S', '昭和', 64],
    ['1989-01-08', 'H', '平成', 1],
    ['2019-04-30', 'H', '平成', 31],
    ['2019-05-01', 'R', '令和', 1],
    ['1926-12-25', 'S', '昭和', 1],
    ['1926-12-24', 'T', '大正', 15],
  ])('%s → %s%i', (date, era, eraName, year) => {
    const w = toWareki(date);
    expect(w).toMatchObject({ era, eraName, year });
  });
  it('月日をそのまま返す', () => {
    expect(toWareki('2004-01-02')).toMatchObject({ month: 1, day: 2 });
  });
});
