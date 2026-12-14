import type { EarthquakePolicy, LifePolicy, Yen } from './types';

function tiered(paid: Yen, t1: Yen, t2: Yen, t3: Yen, add2: Yen, add3: Yen, max: Yen): Yen {
  if (paid <= 0) return 0;
  if (paid <= t1) return paid;
  if (paid <= t2) return Math.ceil(paid / 2) + add2;
  if (paid <= t3) return Math.ceil(paid / 4) + add3;
  return max;
}

/** 式Ⅰ: 新生命・介護医療・新個人年金 */
export const formulaNew = (p: Yen): Yen => tiered(p, 20_000, 40_000, 80_000, 10_000, 20_000, 40_000);
/** 式Ⅱ: 23歳未満の扶養親族がいる場合の新生命 */
export const formulaNewU23 = (p: Yen): Yen => tiered(p, 30_000, 60_000, 120_000, 15_000, 30_000, 60_000);
/** 式Ⅲ: 旧生命・旧個人年金 */
export const formulaOld = (p: Yen): Yen => tiered(p, 25_000, 50_000, 100_000, 12_500, 25_000, 50_000);

export function formulaOldLongTerm(p: Yen): Yen {
  if (p <= 0) return 0;
  if (p <= 10_000) return p;
  if (p <= 20_000) return Math.ceil(p / 2) + 5_000;
  return 15_000;
}

export interface LifeCategoryResult {
  newSum: Yen;
  oldSum: Yen;
  newDed: Yen;
  oldDed: Yen;
  amount: Yen;
}

export interface LifeResult {
  general: LifeCategoryResult;
  care: LifeCategoryResult;
  pension: LifeCategoryResult;
  total: Yen;
}

function sum(ps: LifePolicy[], category: LifePolicy['category'], era: LifePolicy['era']): Yen {
  return ps.filter((p) => p.category === category && p.era === era).reduce((s, p) => s + Math.max(0, p.paid), 0);
}

function combine(newSum: Yen, oldSum: Yen, newDed: Yen, oldDed: Yen, cap: Yen): LifeCategoryResult {
  let amount: Yen;
  if (newSum > 0 && oldSum > 0) amount = Math.max(newDed, oldDed, Math.min(newDed + oldDed, cap));
  else amount = newDed + oldDed;
  return { newSum, oldSum, newDed, oldDed, amount };
}

export function lifeInsuranceDeduction(policies: LifePolicy[], hasUnder23Dependent: boolean): LifeResult {
  const gNew = sum(policies, 'general', 'new');
  const gOld = sum(policies, 'general', 'old');
  const general = combine(
    gNew, gOld,
    hasUnder23Dependent ? formulaNewU23(gNew) : formulaNew(gNew),
    formulaOld(gOld),
    hasUnder23Dependent ? 60_000 : 40_000,
  );
  const cNew = sum(policies, 'care', 'new') + sum(policies, 'care', 'old');
  const care: LifeCategoryResult = { newSum: cNew, oldSum: 0, newDed: formulaNew(cNew), oldDed: 0, amount: formulaNew(cNew) };
  const pNew = sum(policies, 'pension', 'new');
  const pOld = sum(policies, 'pension', 'old');
  const pension = combine(pNew, pOld, formulaNew(pNew), formulaOld(pOld), 40_000);
  return { general, care, pension, total: Math.min(120_000, general.amount + care.amount + pension.amount) };
}

export interface EarthquakeResult {
  eqSum: Yen;
  oldSum: Yen;
  amount: Yen;
}

export function earthquakeDeduction(policies: EarthquakePolicy[]): EarthquakeResult {
  const eqSum = policies.filter((p) => p.type === 'earthquake').reduce((s, p) => s + Math.max(0, p.paid), 0);
  const oldSum = policies.filter((p) => p.type === 'oldLongTerm').reduce((s, p) => s + Math.max(0, p.paid), 0);
  return { eqSum, oldSum, amount: Math.min(50_000, Math.min(eqSum, 50_000) + formulaOldLongTerm(oldSum)) };
}
