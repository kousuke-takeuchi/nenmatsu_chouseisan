import { describe, it, expect } from 'vitest';
import {
  formulaNew, formulaNewU23, formulaOld, formulaOldLongTerm,
  lifeInsuranceDeduction, earthquakeDeduction,
} from './insurance';
import type { LifePolicy, EarthquakePolicy } from './types';

function life(over: Partial<LifePolicy>): LifePolicy {
  return {
    id: 'l', company: 'A生命', kind: '終身', period: '終身', holderName: '本人', beneficiaryName: '妻',
    beneficiaryRelation: '妻', era: 'new', category: 'general', paid: 0, pensionStartDate: '', ...over,
  };
}
function eq(over: Partial<EarthquakePolicy>): EarthquakePolicy {
  return { id: 'e', company: 'B損保', kind: '地震', period: '1年', holderName: '本人', object: '家屋', location: '', type: 'earthquake', paid: 0, ...over };
}

describe('式', () => {
  it.each([
    [20_000, 20_000], [20_001, 20_001], [40_000, 30_000], [40_001, 30_001], [80_000, 40_000], [80_001, 40_000],
  ])('式Ⅰ %i → %i (1円未満切上げ)', (p, d) => expect(formulaNew(p)).toBe(d));
  it.each([
    [30_000, 30_000], [60_000, 45_000], [120_000, 60_000], [200_000, 60_000],
  ])('式Ⅱ %i → %i', (p, d) => expect(formulaNewU23(p)).toBe(d));
  it.each([
    [25_000, 25_000], [50_000, 37_500], [50_001, 37_501], [100_000, 50_000], [100_001, 50_000],
  ])('式Ⅲ %i → %i', (p, d) => expect(formulaOld(p)).toBe(d));
  it.each([
    [10_000, 10_000], [10_001, 10_001], [20_000, 15_000], [30_000, 15_000],
  ])('旧長期損害 %i → %i', (p, d) => expect(formulaOldLongTerm(p)).toBe(d));
});

describe('lifeInsuranceDeduction', () => {
  it('新だけ', () => {
    const r = lifeInsuranceDeduction([life({ paid: 100_000 })], false);
    expect(r.general).toEqual({ newSum: 100_000, oldSum: 0, newDed: 40_000, oldDed: 0, amount: 40_000 });
  });
  it('新と旧の両方: 合計は 4万円が上限、旧だけの方が大きければ旧', () => {
    const r1 = lifeInsuranceDeduction([life({ paid: 30_000 }), life({ era: 'old', paid: 30_000 })], false);
    expect(r1.general.amount).toBe(40_000); // 25,000 + 27,500 → 上限 40,000
    const r2 = lifeInsuranceDeduction([life({ paid: 10_000 }), life({ era: 'old', paid: 120_000 })], false);
    expect(r2.general.amount).toBe(50_000); // 旧だけで 50,000
  });
  it('23歳未満の扶養親族がいれば一般の新は式Ⅱ、合計上限 6万円', () => {
    const r = lifeInsuranceDeduction([life({ paid: 200_000 })], true);
    expect(r.general.amount).toBe(60_000);
    const r2 = lifeInsuranceDeduction([life({ paid: 60_000 }), life({ era: 'old', paid: 60_000 })], true);
    expect(r2.general.amount).toBe(60_000); // 45,000 + 40,000 → 上限 60,000
  });
  it('介護医療は式Ⅰだけ、個人年金は新旧', () => {
    const r = lifeInsuranceDeduction([
      life({ category: 'care', paid: 100_000 }),
      life({ category: 'pension', era: 'old', paid: 100_000 }),
    ], false);
    expect(r.care.amount).toBe(40_000);
    expect(r.pension.amount).toBe(50_000);
  });
  it('3区分の合計は 12万円が上限', () => {
    const r = lifeInsuranceDeduction([
      life({ paid: 200_000 }),
      life({ category: 'care', paid: 200_000 }),
      life({ category: 'pension', era: 'old', paid: 200_000 }),
    ], true);
    expect(r.general.amount + r.care.amount + r.pension.amount).toBe(150_000);
    expect(r.total).toBe(120_000);
  });
});

describe('earthquakeDeduction', () => {
  it('地震保険料は全額、上限 5万円', () => {
    expect(earthquakeDeduction([eq({ paid: 30_000 })]).amount).toBe(30_000);
    expect(earthquakeDeduction([eq({ paid: 70_000 })]).amount).toBe(50_000);
  });
  it('両方あれば合計して上限 5万円', () => {
    expect(earthquakeDeduction([eq({ paid: 40_000 }), eq({ type: 'oldLongTerm', paid: 30_000 })]))
      .toEqual({ eqSum: 40_000, oldSum: 30_000, amount: 50_000 });
  });
});
