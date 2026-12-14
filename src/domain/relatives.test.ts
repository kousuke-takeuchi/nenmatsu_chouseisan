import { describe, it, expect } from 'vitest';
import { classifyRelative, tokuteiShinzokuDeduction, disabilityDeduction } from './relatives';
import type { Relative } from './types';

function rel(over: Partial<Relative>): Relative {
  return {
    id: 'r1', name: '山田 太郎', kana: 'ヤマダ タロウ', birthDate: '2000-06-01', myNumber: '',
    relationKind: 'child', relationLabel: '長男', cohabiting: true, address: '', nonResident: false,
    income: { salaryRevenue: 0, otherIncome: 0 }, disability: 'none', changeNote: '',
    ...over,
  };
}

describe('classifyRelative (2026)', () => {
  it('16歳未満は年少 (控除 0)', () => {
    expect(classifyRelative(rel({ birthDate: '2015-04-01' }), 2026)).toMatchObject({ cls: 'nensho', dependentDeduction: 0, age: 11 });
  });
  it('16-18歳は一般 38万円', () => {
    expect(classifyRelative(rel({ birthDate: '2010-04-01' }), 2026)).toMatchObject({ cls: 'ippan', dependentDeduction: 380_000 });
  });
  it('19-22歳で所得 62万円以下は特定扶養 63万円', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', income: { salaryRevenue: 1_360_000, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'tokutei', total: 620_000, dependentDeduction: 630_000 });
  });
  it('19-22歳で所得 62万円超 123万円以下は特定親族', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', income: { salaryRevenue: 1_500_000, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'tokuteiShinzoku', total: 760_000, dependentDeduction: 0, tokuteiShinzokuDeduction: 630_000 });
  });
  it('70歳以上の同居の父母は同居老親等 58万円', () => {
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'parent', relationLabel: '父' }), 2026))
      .toMatchObject({ cls: 'dokyoRoshin', dependentDeduction: 580_000 });
  });
  it('70歳以上で別居、または直系尊属でなければ老人扶養 48万円', () => {
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'parent', cohabiting: false }), 2026).cls).toBe('rojin');
    expect(classifyRelative(rel({ birthDate: '1950-04-01', relationKind: 'sibling' }), 2026).cls).toBe('rojin');
  });
  it('所得が多ければ対象外', () => {
    expect(classifyRelative(rel({ birthDate: '1990-04-01', income: { salaryRevenue: 1_360_001, otherIncome: 0 } }), 2026))
      .toMatchObject({ cls: 'excluded', dependentDeduction: 0 });
  });
  it('扶養親族の同居特別障害者は 75万円', () => {
    expect(classifyRelative(rel({ birthDate: '1990-04-01', disability: 'special' }), 2026).disabilityDeduction).toBe(750_000);
  });
  it('年少扶養親族の障害者控除も受けられる', () => {
    expect(classifyRelative(rel({ birthDate: '2015-04-01', disability: 'general' }), 2026).disabilityDeduction).toBe(270_000);
  });
  it('特定親族には障害者控除が無い', () => {
    expect(classifyRelative(rel({ birthDate: '2005-04-01', disability: 'general', income: { salaryRevenue: 1_500_000, otherIncome: 0 } }), 2026).disabilityDeduction).toBe(0);
  });
  it('生年月日が無ければ対象外', () => {
    expect(classifyRelative(rel({ birthDate: '' }), 2026)).toMatchObject({ cls: 'excluded', age: null });
  });
});

describe('tokuteiShinzokuDeduction', () => {
  it.each([
    [620_000, 0],
    [620_001, 630_000],
    [850_000, 630_000],
    [850_001, 610_000],
    [1_200_001, 30_000],
    [1_230_000, 30_000],
    [1_230_001, 0],
  ])('%i → %i', (total, ded) => {
    expect(tokuteiShinzokuDeduction(total)).toBe(ded);
  });
});

describe('disabilityDeduction', () => {
  it.each([
    ['none', true, 0],
    ['general', false, 270_000],
    ['special', false, 400_000],
    ['special', true, 750_000],
  ] as const)('%s 同居=%s → %i', (d, cohab, ded) => {
    expect(disabilityDeduction(d, cohab)).toBe(ded);
  });
});
