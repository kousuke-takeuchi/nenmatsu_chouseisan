import { R8 } from './rules/r8';
import type { IncomeEstimate, Yen } from './types';

/** 給与所得控除後の給与等の金額 (令和8年分) */
export function salaryIncome(revenue: Yen): Yen {
  const a = Math.max(0, Math.floor(revenue));
  if (a < 741_000) return 0;
  if (a < 2_191_000) return a - 740_000;
  if (a < 2_193_000) return 1_451_000;
  if (a < 2_196_000) return 1_453_000;
  if (a < 2_200_000) return 1_456_000;
  if (a < 6_600_000) {
    const b = Math.floor(a / 4 / 1000) * 1000;
    // b は 1000 の倍数なので整数演算で誤差が出ない
    return a < 3_600_000 ? (b * 28) / 10 - 80_000 : (b * 32) / 10 - 440_000;
  }
  if (a < 8_500_000) return Math.floor((a * 9) / 10) - 1_100_000;
  return a - 1_950_000;
}

export function incomeAdjustmentAmount(revenue: Yen, eligible: boolean): Yen {
  const { threshold, cap, max } = R8.incomeAdjustment;
  if (!eligible || revenue <= threshold) return 0;
  return Math.min(max, Math.ceil((Math.min(revenue, cap) - threshold) / 10));
}

export function totalIncome(est: IncomeEstimate, adjustment: Yen = 0): Yen {
  return Math.max(0, salaryIncome(est.salaryRevenue) - adjustment) + Math.max(0, est.otherIncome);
}

export function basicDeduction(total: Yen): Yen {
  for (const b of R8.basicDeduction) if (total <= b.upTo) return b.value;
  return 0;
}

export type Kubun1 = 'A' | 'B' | 'C';

export function kubun1(total: Yen): Kubun1 | null {
  if (total <= 9_000_000) return 'A';
  if (total <= 9_500_000) return 'B';
  if (total <= R8.spouseSelfIncomeLimit) return 'C';
  return null;
}
