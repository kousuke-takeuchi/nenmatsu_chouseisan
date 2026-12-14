import { R8 } from './rules/r8';
import { ageAtYearEnd } from './age';
import { totalIncome } from './income';
import type { Disability, Relative, RelationKind, Yen } from './types';

export type RelativeClass = 'nensho' | 'ippan' | 'tokutei' | 'rojin' | 'dokyoRoshin' | 'tokuteiShinzoku' | 'excluded';

/** 扶養親族に当たる区分 (年少を含む) */
export const DEPENDENT_CLASSES: readonly RelativeClass[] = ['nensho', 'ippan', 'tokutei', 'rojin', 'dokyoRoshin'];

const LINEAL_ASCENDANTS: readonly (RelationKind | '')[] = ['parent', 'grandparent', 'spouseParent', 'spouseGrandparent'];

export interface RelativeResult {
  id: string;
  age: number | null;
  total: Yen;
  cls: RelativeClass;
  dependentDeduction: Yen;
  tokuteiShinzokuDeduction: Yen;
  disabilityDeduction: Yen;
}

export function tokuteiShinzokuDeduction(total: Yen): Yen {
  if (total <= R8.dependentIncomeLimit) return 0;
  for (const r of R8.tokuteiShinzokuTable) if (total <= r.upTo) return r.value;
  return 0;
}

export function disabilityDeduction(d: Disability, cohabiting: boolean): Yen {
  if (d === 'general') return R8.personal.disabled;
  if (d === 'special') return cohabiting ? R8.personal.cohabitingSpecialDisabled : R8.personal.specialDisabled;
  return 0;
}

function classOf(r: Relative, age: number, total: Yen): RelativeClass {
  const a = R8.age;
  if (total <= R8.dependentIncomeLimit) {
    if (age < a.minDependent) return 'nensho';
    if (age >= a.elderly) return LINEAL_ASCENDANTS.includes(r.relationKind) && r.cohabiting ? 'dokyoRoshin' : 'rojin';
    if (age >= a.tokuteiFrom && age <= a.tokuteiTo) return 'tokutei';
    return 'ippan';
  }
  if (age >= a.tokuteiFrom && age <= a.tokuteiTo && tokuteiShinzokuDeduction(total) > 0) return 'tokuteiShinzoku';
  return 'excluded';
}

const DEPENDENT_AMOUNT: Record<RelativeClass, Yen> = {
  nensho: 0,
  ippan: R8.personal.ippan,
  tokutei: R8.personal.tokutei,
  rojin: R8.personal.rojin,
  dokyoRoshin: R8.personal.dokyoRoshin,
  tokuteiShinzoku: 0,
  excluded: 0,
};

export function classifyRelative(r: Relative, year: number): RelativeResult {
  const age = ageAtYearEnd(r.birthDate, year);
  const total = totalIncome(r.income);
  if (age === null) {
    return { id: r.id, age, total, cls: 'excluded', dependentDeduction: 0, tokuteiShinzokuDeduction: 0, disabilityDeduction: 0 };
  }
  const cls = classOf(r, age, total);
  const isDependent = DEPENDENT_CLASSES.includes(cls);
  return {
    id: r.id,
    age,
    total,
    cls,
    dependentDeduction: DEPENDENT_AMOUNT[cls],
    tokuteiShinzokuDeduction: cls === 'tokuteiShinzoku' ? tokuteiShinzokuDeduction(total) : 0,
    disabilityDeduction: isDependent ? disabilityDeduction(r.disability, r.cohabiting) : 0,
  };
}
