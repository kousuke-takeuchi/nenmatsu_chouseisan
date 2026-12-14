/**
 * 設計書 5 章の判定表の境目 (各行の上限ちょうどと +1 円、年齢の境目の生年月日) を網羅する。
 * 期待値は設計書の表から直接書き、rules/r8.ts の値は使わない。
 */
import { describe, it, expect } from 'vitest';
import { salaryIncome, basicDeduction, kubun1, incomeAdjustmentAmount } from './income';
import { spouseDeduction } from './spouse';
import { classifyRelative, tokuteiShinzokuDeduction } from './relatives';
import { formulaNew, formulaNewU23, formulaOld, formulaOldLongTerm, lifeInsuranceDeduction, earthquakeDeduction } from './insurance';
import { summarize } from './deductions';
import { emptyAnswers, newEarthquakePolicy, newLifePolicy, newRelative } from '../model/answers';
import type { Answers, Relative, RelationKind } from './types';

const rel = (birthDate: string, total = 0, relationKind: RelationKind = 'child', cohabiting = true): Relative => ({
  ...newRelative(), id: birthDate, name: 'x', birthDate, relationKind, cohabiting, income: { salaryRevenue: 0, otherIncome: total },
});

/** 給与収入 0、給与以外の所得で合計所得を作る */
function withSelfTotal(total: number): Answers {
  const a = emptyAnswers();
  a.income.salaryRevenue = 0;
  a.income.otherIncome = total;
  return a;
}

describe('5.1 給与所得の境目', () => {
  it.each([
    [740_999, 0],
    [741_000, 1_000],
    [2_190_999, 1_450_999],
    [2_191_000, 1_451_000],
    [2_192_999, 1_451_000],
    [2_193_000, 1_453_000],
    [2_195_999, 1_453_000],
    [2_196_000, 1_456_000],
    [2_199_999, 1_456_000],
    [2_200_000, 1_460_000], // B = 550,000
    [3_599_999, 2_437_200], // B = 899,000
    [3_600_000, 2_440_000], // B = 900,000
    [6_599_999, 4_836_800], // B = 1,649,000
    [6_600_000, 4_840_000],
    [8_499_999, 6_549_999],
    [8_500_000, 6_550_000],
  ])('給与収入 %i → %i', (rev, expected) => {
    expect(salaryIncome(rev)).toBe(expected);
  });
});

describe('5.2 基礎控除と区分Ⅰの境目', () => {
  it.each([
    [4_890_000, 1_040_000, 'A'],
    [4_890_001, 670_000, 'A'],
    [6_550_000, 670_000, 'A'],
    [6_550_001, 620_000, 'A'],
    [9_000_000, 620_000, 'A'],
    [9_000_001, 620_000, 'B'],
    [9_500_000, 620_000, 'B'],
    [9_500_001, 620_000, 'C'],
    [10_000_000, 620_000, 'C'],
    [10_000_001, 620_000, null],
    [23_500_000, 620_000, null],
    [23_500_001, 480_000, null],
    [24_000_000, 480_000, null],
    [24_000_001, 320_000, null],
    [24_500_000, 320_000, null],
    [24_500_001, 160_000, null],
    [25_000_000, 160_000, null],
    [25_000_001, 0, null],
  ])('合計所得 %i → 基礎控除 %i、区分Ⅰ %s', (total, basic, k) => {
    expect(basicDeduction(total)).toBe(basic);
    expect(kubun1(total)).toBe(k);
  });
  it('summarize でも合計所得 2,400万円・2,450万円ちょうどは上の行', () => {
    expect(summarize(withSelfTotal(24_000_000)).self.basic).toBe(480_000);
    expect(summarize(withSelfTotal(24_500_000)).self.basic).toBe(320_000);
  });
});

describe('5.3 配偶者控除・配偶者特別控除の境目', () => {
  // 本人の合計所得: A = 900万円ちょうど、B = 900万円超 950万円、C = 950万円超 1,000万円
  const SELF = { A: 9_000_000, B: 9_000_001, C: 10_000_000 } as const;
  const SELF_B_MAX = 9_500_000;
  const SELF_C_MIN = 9_500_001;
  it.each([
    // [配偶者の合計所得, 年齢, 区分Ⅱ, A, B, C]
    [620_000, 70, '①', 480_000, 320_000, 160_000],
    [620_000, 69, '②', 380_000, 260_000, 130_000],
    [620_001, 69, '③', 380_000, 260_000, 130_000],
    [950_000, 69, '③', 380_000, 260_000, 130_000],
    [950_001, 69, '④', 360_000, 240_000, 120_000],
    [1_000_000, 69, '④', 360_000, 240_000, 120_000],
    [1_000_001, 69, '④', 310_000, 210_000, 110_000],
    [1_050_000, 69, '④', 310_000, 210_000, 110_000],
    [1_050_001, 69, '④', 260_000, 180_000, 90_000],
    [1_100_000, 69, '④', 260_000, 180_000, 90_000],
    [1_100_001, 69, '④', 210_000, 140_000, 70_000],
    [1_150_000, 69, '④', 210_000, 140_000, 70_000],
    [1_150_001, 69, '④', 160_000, 110_000, 60_000],
    [1_200_000, 69, '④', 160_000, 110_000, 60_000],
    [1_200_001, 69, '④', 110_000, 80_000, 40_000],
    [1_250_000, 69, '④', 110_000, 80_000, 40_000],
    [1_250_001, 69, '④', 60_000, 40_000, 20_000],
    [1_300_000, 69, '④', 60_000, 40_000, 20_000],
    [1_300_001, 69, '④', 30_000, 20_000, 10_000],
    [1_330_000, 69, '④', 30_000, 20_000, 10_000],
  ] as const)('配偶者 %i 円・%i 歳 → %s (A %i / B %i / C %i)', (sp, age, k2, a, b, c) => {
    for (const [col, amount] of [[SELF.A, a], [SELF.B, b], [SELF_B_MAX, b], [SELF_C_MIN, c], [SELF.C, c]] as const) {
      const r = spouseDeduction(col, sp, age);
      expect(r.kubun2).toBe(k2);
      expect(r.kind).toBe(k2 === '①' || k2 === '②' ? 'deduction' : 'special');
      expect(r.amount).toBe(amount);
    }
  });
  it('配偶者 133万円超は対象外', () => {
    expect(spouseDeduction(SELF.A, 1_330_001, 50)).toMatchObject({ kind: null, kubun2: null, amount: 0 });
  });
  it('本人 1,000万円超は対象外 (同一生計配偶者には当たる)', () => {
    expect(spouseDeduction(10_000_001, 0, 50)).toMatchObject({ kind: null, kubun2: null, amount: 0, sameLivelihood: true });
  });
  it('同一生計配偶者は 62万円以下', () => {
    expect(spouseDeduction(SELF.A, 620_000, 50).sameLivelihood).toBe(true);
    expect(spouseDeduction(SELF.A, 620_001, 50).sameLivelihood).toBe(false);
  });
  it('老人の配偶者は昭和32年1月1日以前生まれ', () => {
    const a = emptyAnswers();
    a.income.salaryRevenue = 5_000_000;
    a.spouse = { ...a.spouse, exists: true, name: 'x', birthDate: '1957-01-01' };
    expect(summarize(a).spouse).toMatchObject({ kubun2: '①', amount: 480_000 });
    a.spouse.birthDate = '1957-01-02';
    expect(summarize(a).spouse).toMatchObject({ kubun2: '②', amount: 380_000 });
  });
});

describe('5.4 特定親族特別控除の境目', () => {
  it.each([
    [620_000, 0],
    [620_001, 630_000],
    [850_000, 630_000],
    [850_001, 610_000],
    [900_000, 610_000],
    [900_001, 510_000],
    [950_000, 510_000],
    [950_001, 410_000],
    [1_000_000, 410_000],
    [1_000_001, 310_000],
    [1_050_000, 310_000],
    [1_050_001, 210_000],
    [1_100_000, 210_000],
    [1_100_001, 110_000],
    [1_150_000, 110_000],
    [1_150_001, 60_000],
    [1_200_000, 60_000],
    [1_200_001, 30_000],
    [1_230_000, 30_000],
    [1_230_001, 0],
  ])('合計所得 %i → %i', (total, expected) => {
    expect(tokuteiShinzokuDeduction(total)).toBe(expected);
  });
  it('対象は平成16年1月2日〜平成20年1月1日生まれ (19〜22歳)', () => {
    expect(classifyRelative(rel('2004-01-02', 620_001), 2026)).toMatchObject({ cls: 'tokuteiShinzoku', tokuteiShinzokuDeduction: 630_000 });
    expect(classifyRelative(rel('2008-01-01', 620_001), 2026).cls).toBe('tokuteiShinzoku');
    expect(classifyRelative(rel('2004-01-01', 620_001), 2026)).toMatchObject({ cls: 'excluded', tokuteiShinzokuDeduction: 0 });
    expect(classifyRelative(rel('2008-01-02', 620_001), 2026).cls).toBe('excluded');
    expect(classifyRelative(rel('2005-01-01', 1_230_000), 2026).cls).toBe('tokuteiShinzoku');
    expect(classifyRelative(rel('2005-01-01', 1_230_001), 2026).cls).toBe('excluded');
  });
});

describe('5.5 所得金額調整控除の境目', () => {
  it.each([
    [8_500_000, 0],
    [8_500_001, 1],
    [8_500_010, 1],
    [8_500_011, 2],
    [10_000_000, 150_000],
    [10_000_001, 150_000],
  ])('給与収入 %i → %i', (rev, expected) => {
    expect(incomeAdjustmentAmount(rev, true)).toBe(expected);
  });
  it('23歳未満の扶養親族は平成16年1月2日以後生まれ', () => {
    const a = emptyAnswers();
    a.income.salaryRevenue = 9_000_000;
    a.relatives = [rel('2004-01-02')];
    expect(summarize(a).adjustment).toMatchObject({ eligible: true, reason: 'under23' });
    expect(summarize(a).self.adjustment).toBe(50_000);
    a.relatives = [rel('2004-01-01')];
    expect(summarize(a).adjustment.eligible).toBe(false);
  });
  it('給与収入 850万円ちょうどは対象外', () => {
    const a = emptyAnswers();
    a.income.salaryRevenue = 8_500_000;
    a.relatives = [rel('2010-01-01')];
    expect(summarize(a).adjustment.eligible).toBe(false);
  });
});

describe('5.6 扶養親族の区分の境目', () => {
  it.each([
    ['2011-01-02', 'nensho', 0],
    ['2011-01-01', 'ippan', 380_000],
    ['2008-01-02', 'ippan', 380_000],
    ['2008-01-01', 'tokutei', 630_000],
    ['2004-01-02', 'tokutei', 630_000],
    ['2004-01-01', 'ippan', 380_000],
    ['1957-01-02', 'ippan', 380_000],
    ['1957-01-01', 'rojin', 480_000],
  ] as const)('令和8年分 %s 生まれ → %s', (birth, cls, amount) => {
    expect(classifyRelative(rel(birth), 2026)).toMatchObject({ cls, dependentDeduction: amount });
  });
  it('令和9年分は生年月日の境目を 1 年ずらす (22/23 歳)', () => {
    expect(classifyRelative(rel('2005-01-02'), 2027).cls).toBe('tokutei');
    expect(classifyRelative(rel('2005-01-01'), 2027).cls).toBe('ippan');
    expect(classifyRelative(rel('2009-01-01'), 2027).cls).toBe('tokutei');
    expect(classifyRelative(rel('2009-01-02'), 2027).cls).toBe('ippan');
    expect(classifyRelative(rel('2005-01-02', 620_001), 2027).cls).toBe('tokuteiShinzoku');
    expect(classifyRelative(rel('2005-01-01', 620_001), 2027).cls).toBe('excluded');
  });
  it('同居老親等は直系尊属で同居の 70 歳以上', () => {
    expect(classifyRelative(rel('1957-01-01', 0, 'parent', true), 2026)).toMatchObject({ cls: 'dokyoRoshin', dependentDeduction: 580_000 });
    expect(classifyRelative(rel('1957-01-01', 0, 'parent', false), 2026).cls).toBe('rojin');
    expect(classifyRelative(rel('1957-01-02', 0, 'parent', true), 2026).cls).toBe('ippan');
  });
  it('扶養親族の所得は 62万円以下', () => {
    expect(classifyRelative(rel('2000-06-01', 620_000), 2026).cls).toBe('ippan');
    expect(classifyRelative(rel('2000-06-01', 620_001), 2026).cls).toBe('excluded');
  });
  it('障害者 27万円 / 特別障害者 40万円 / 同居特別障害者 75万円', () => {
    expect(classifyRelative({ ...rel('2000-06-01'), disability: 'general' }, 2026).disabilityDeduction).toBe(270_000);
    expect(classifyRelative({ ...rel('2000-06-01', 0, 'child', false), disability: 'special' }, 2026).disabilityDeduction).toBe(400_000);
    expect(classifyRelative({ ...rel('2000-06-01'), disability: 'special' }, 2026).disabilityDeduction).toBe(750_000);
  });
  it('寡婦・ひとり親は本人の合計所得 500万円以下', () => {
    for (const [status, amount] of [['widow', 270_000], ['singleParent', 350_000]] as const) {
      const a = withSelfTotal(5_000_000);
      a.self.widowStatus = status;
      expect(summarize(a).selfPersonal[status]).toBe(amount);
      a.income.otherIncome = 5_000_001;
      expect(summarize(a).selfPersonal[status]).toBe(0);
    }
  });
  it('勤労学生は合計所得 89万円以下かつ給与以外の所得 10万円以下', () => {
    const a = emptyAnswers();
    a.self.workingStudent = true;
    a.income.salaryRevenue = 1_530_000; // 給与所得 790,000
    a.income.otherIncome = 100_000; // 合計 890,000
    expect(summarize(a).selfPersonal.workingStudent).toBe(270_000);
    a.income.otherIncome = 100_001; // 合計 890,001、給与以外も 10万円超
    expect(summarize(a).selfPersonal.workingStudent).toBe(0);
    a.income.salaryRevenue = 1_530_001; // 合計 890,001、給与以外は 10万円ちょうど
    a.income.otherIncome = 100_000;
    expect(summarize(a).selfPersonal.workingStudent).toBe(0);
    a.income.salaryRevenue = 1_000_000; // 合計 360,001 だが給与以外が 10万円超
    a.income.otherIncome = 100_001;
    expect(summarize(a).selfPersonal.workingStudent).toBe(0);
  });
});

describe('5.7 生命保険料控除の境目', () => {
  it.each([
    [20_000, 20_000],
    [20_001, 20_001],
    [40_000, 30_000],
    [40_001, 30_001],
    [80_000, 40_000],
    [80_001, 40_000],
  ])('式Ⅰ %i → %i', (p, expected) => {
    expect(formulaNew(p)).toBe(expected);
  });
  it.each([
    [30_000, 30_000],
    [30_001, 30_001],
    [60_000, 45_000],
    [60_001, 45_001],
    [120_000, 60_000],
    [120_001, 60_000],
  ])('式Ⅱ %i → %i', (p, expected) => {
    expect(formulaNewU23(p)).toBe(expected);
  });
  it.each([
    [25_000, 25_000],
    [25_001, 25_001],
    [50_000, 37_500],
    [50_001, 37_501],
    [100_000, 50_000],
    [100_001, 50_000],
  ])('式Ⅲ %i → %i', (p, expected) => {
    expect(formulaOld(p)).toBe(expected);
  });

  const life = (category: 'general' | 'care' | 'pension', era: 'new' | 'old', paid: number) => ({ ...newLifePolicy(), category, era, paid });
  it('一般: 新旧両方は合計 4万円 (特例 6万円) が上限、旧だけなら 5万円', () => {
    expect(lifeInsuranceDeduction([life('general', 'new', 40_000), life('general', 'old', 25_000)], false).general.amount).toBe(40_000);
    expect(lifeInsuranceDeduction([life('general', 'new', 60_000), life('general', 'old', 50_000)], true).general.amount).toBe(60_000);
    expect(lifeInsuranceDeduction([life('general', 'new', 20_000), life('general', 'old', 100_001)], false).general.amount).toBe(50_000);
  });
  it('個人年金: 新旧両方は 4万円が上限、介護医療は式Ⅰで 4万円', () => {
    expect(lifeInsuranceDeduction([life('pension', 'new', 40_000), life('pension', 'old', 25_000)], false).pension.amount).toBe(40_000);
    expect(lifeInsuranceDeduction([life('care', 'new', 80_001)], true).care.amount).toBe(40_000);
  });
  it('3 区分の合計は 12万円が上限', () => {
    const r = lifeInsuranceDeduction([life('general', 'old', 100_001), life('care', 'new', 80_001), life('pension', 'old', 100_001)], false);
    expect(r.general.amount + r.care.amount + r.pension.amount).toBe(140_000);
    expect(r.total).toBe(120_000);
  });
  it('23歳未満の特例は平成16年1月2日以後生まれの扶養親族 (16歳未満を含む、所得 62万円以下)', () => {
    const a = emptyAnswers();
    a.income.salaryRevenue = 5_000_000;
    a.lifePolicies = [life('general', 'new', 120_001)];
    a.relatives = [rel('2004-01-02')];
    expect(summarize(a).life.general.amount).toBe(60_000);
    a.relatives = [rel('2020-06-01')];
    expect(summarize(a).life.general.amount).toBe(60_000);
    a.relatives = [rel('2004-01-01')];
    expect(summarize(a).life.general.amount).toBe(40_000);
    a.relatives = [rel('2005-06-01', 620_001)]; // 特定親族は扶養親族ではない
    expect(summarize(a).life.general.amount).toBe(40_000);
  });
});

describe('5.8 地震保険料控除の境目', () => {
  const eq = (type: 'earthquake' | 'oldLongTerm', paid: number) => ({ ...newEarthquakePolicy(), type, paid });
  it.each([
    [10_000, 10_000],
    [10_001, 10_001],
    [20_000, 15_000],
    [20_001, 15_000],
  ])('旧長期 %i → %i', (p, expected) => {
    expect(formulaOldLongTerm(p)).toBe(expected);
  });
  it('地震保険料は全額、上限 5万円', () => {
    expect(earthquakeDeduction([eq('earthquake', 50_000)]).amount).toBe(50_000);
    expect(earthquakeDeduction([eq('earthquake', 50_001)]).amount).toBe(50_000);
  });
  it('両方ある場合は合計し、上限 5万円', () => {
    expect(earthquakeDeduction([eq('earthquake', 35_000), eq('oldLongTerm', 15_000)]).amount).toBe(47_500);
    expect(earthquakeDeduction([eq('earthquake', 35_000), eq('oldLongTerm', 20_001)]).amount).toBe(50_000);
  });
});
