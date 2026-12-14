import { R8 } from './rules/r8';
import { DEPENDENT_CLASSES, type RelativeResult } from './relatives';
import type { Answers } from './types';

export type AdjustmentReason = 'selfSpecial' | 'spouseSpecial' | 'dependentSpecial' | 'under23';

export interface AdjustmentCheck {
  eligible: boolean;
  reason: AdjustmentReason | null;
  relativeId: string | null;
}

export function checkIncomeAdjustment(a: Answers, relatives: RelativeResult[], spouseSameLivelihood: boolean): AdjustmentCheck {
  const none: AdjustmentCheck = { eligible: false, reason: null, relativeId: null };
  if (a.income.salaryRevenue <= R8.incomeAdjustment.threshold) return none;
  if (a.self.disability === 'special') return { eligible: true, reason: 'selfSpecial', relativeId: null };
  if (a.spouse.exists && spouseSameLivelihood && a.spouse.disability === 'special') {
    return { eligible: true, reason: 'spouseSpecial', relativeId: null };
  }
  const deps = relatives.filter((r) => DEPENDENT_CLASSES.includes(r.cls));
  const special = deps.find((r) => a.relatives.find((x) => x.id === r.id)?.disability === 'special');
  if (special) return { eligible: true, reason: 'dependentSpecial', relativeId: special.id };
  const young = deps.find((r) => r.age !== null && r.age < R8.age.under);
  if (young) return { eligible: true, reason: 'under23', relativeId: young.id };
  return none;
}
