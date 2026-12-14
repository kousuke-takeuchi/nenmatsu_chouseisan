import { describe, it, expect } from 'vitest';
import { salaryIncome, incomeAdjustmentAmount, totalIncome, basicDeduction, kubun1 } from './income';

describe('salaryIncome (令和8年分)', () => {
  it.each([
    [0, 0],
    [740_999, 0],
    [741_000, 1_000],
    [1_360_000, 620_000], // 扶養の上限 62万円に当たる給与収入
    [2_190_999, 1_450_999],
    [2_191_000, 1_451_000],
    [2_192_999, 1_451_000],
    [2_193_000, 1_453_000],
    [2_196_000, 1_456_000],
    [2_199_999, 1_456_000],
    [2_200_000, 1_460_000],
    [2_384_000, 1_588_800], // 冊子の表で確認した値
    [3_599_999, 2_437_200],
    [3_600_000, 2_440_000],
    [6_276_000, 4_580_800], // 冊子の表で確認した値
    [6_599_999, 4_836_800],
    [6_600_000, 4_840_000],
    [8_499_999, 6_549_999],
    [8_500_000, 6_550_000],
    [10_000_000, 8_050_000],
  ])('収入 %i → 所得 %i', (rev, inc) => {
    expect(salaryIncome(rev)).toBe(inc);
  });
});

describe('incomeAdjustmentAmount', () => {
  it('要件を満たさなければ 0', () => {
    expect(incomeAdjustmentAmount(9_000_000, false)).toBe(0);
  });
  it('850万円以下は 0', () => {
    expect(incomeAdjustmentAmount(8_500_000, true)).toBe(0);
  });
  it('(収入 - 850万円) × 10%、1円未満切上げ', () => {
    expect(incomeAdjustmentAmount(8_765_432, true)).toBe(26_544);
  });
  it('1,000万円を超える分は数えず最大 15万円', () => {
    expect(incomeAdjustmentAmount(12_000_000, true)).toBe(150_000);
  });
});

describe('totalIncome', () => {
  it('給与所得 - 調整控除 + 給与以外の所得', () => {
    expect(totalIncome({ salaryRevenue: 9_000_000, otherIncome: 100_000 }, 50_000)).toBe(7_050_000 - 50_000 + 100_000);
  });
  it('負にならない', () => {
    expect(totalIncome({ salaryRevenue: 0, otherIncome: -5 })).toBe(0);
  });
});

describe('basicDeduction', () => {
  it.each([
    [0, 1_040_000],
    [4_890_000, 1_040_000],
    [4_890_001, 670_000],
    [6_550_000, 670_000],
    [6_550_001, 620_000],
    [23_500_000, 620_000],
    [23_500_001, 480_000],
    [24_000_001, 320_000],
    [24_500_001, 160_000],
    [25_000_000, 160_000],
    [25_000_001, 0],
  ])('合計所得 %i → %i', (total, ded) => {
    expect(basicDeduction(total)).toBe(ded);
  });
});

describe('kubun1', () => {
  it.each([
    [9_000_000, 'A'],
    [9_000_001, 'B'],
    [9_500_000, 'B'],
    [9_500_001, 'C'],
    [10_000_000, 'C'],
    [10_000_001, null],
  ])('%i → %s', (total, k) => {
    expect(kubun1(total)).toBe(k);
  });
});
