import { describe, it, expect } from 'vitest';
import { spouseDeduction } from './spouse';

describe('spouseDeduction', () => {
  it('配偶者 62万円以下・70歳未満・本人 A → 配偶者控除 38万円 ②', () => {
    expect(spouseDeduction(5_000_000, 620_000, 40)).toEqual({ kind: 'deduction', kubun2: '②', amount: 380_000, sameLivelihood: true });
  });
  it('70歳以上 → ① 老人、本人 B なら 32万円', () => {
    expect(spouseDeduction(9_200_000, 0, 70)).toEqual({ kind: 'deduction', kubun2: '①', amount: 320_000, sameLivelihood: true });
  });
  it('62万円超 95万円以下 → ③ 配偶者特別控除、本人 C なら 13万円', () => {
    expect(spouseDeduction(9_600_000, 620_001, 40)).toEqual({ kind: 'special', kubun2: '③', amount: 130_000, sameLivelihood: false });
  });
  it.each([
    [950_001, 360_000],
    [1_000_000, 360_000],
    [1_000_001, 310_000],
    [1_250_001, 60_000],
    [1_330_000, 30_000],
    [1_330_001, 0],
  ])('配偶者 %i → 本人 A で %i', (spouseTotal, amount) => {
    expect(spouseDeduction(4_000_000, spouseTotal, 40).amount).toBe(amount);
  });
  it('本人 1,000万円超は受けられない', () => {
    expect(spouseDeduction(10_000_001, 0, 40)).toEqual({ kind: null, kubun2: null, amount: 0, sameLivelihood: true });
  });
});
