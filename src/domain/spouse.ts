import { R8 } from './rules/r8';
import { kubun1 } from './income';
import type { Yen } from './types';

export type Kubun2 = '①' | '②' | '③' | '④';

export interface SpouseResult {
  kind: 'deduction' | 'special' | null;
  kubun2: Kubun2 | null;
  amount: Yen;
  /** 同一生計配偶者 (合計所得 62万円以下) か */
  sameLivelihood: boolean;
}

export function spouseDeduction(selfTotal: Yen, spouseTotal: Yen, spouseAge: number): SpouseResult {
  const sameLivelihood = spouseTotal <= R8.dependentIncomeLimit;
  const k = kubun1(selfTotal);
  if (!k) return { kind: null, kubun2: null, amount: 0, sameLivelihood };
  const col = k === 'A' ? 'a' : k === 'B' ? 'b' : 'c';
  if (sameLivelihood) {
    const elderly = spouseAge >= R8.age.elderly;
    const row = elderly ? R8.spouseDeduction.elderly : R8.spouseDeduction.normal;
    return { kind: 'deduction', kubun2: elderly ? '①' : '②', amount: row[col], sameLivelihood };
  }
  for (const row of R8.spouseSpecialTable) {
    if (spouseTotal <= row.upTo) {
      return { kind: 'special', kubun2: row.upTo <= 950_000 ? '③' : '④', amount: row[col], sameLivelihood };
    }
  }
  return { kind: null, kubun2: null, amount: 0, sameLivelihood };
}
