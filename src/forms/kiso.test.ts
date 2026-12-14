import { describe, it, expect } from 'vitest';
import { kisoSheets, KISO_LAYOUT } from './kiso';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import * as fx from './fixtures';

describe('kisoSheets', () => {
  it('独身: 基礎控除だけ', () => {
    const a = fx.single();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'basic.total': '3,560,000', 'basic.check.0': '✓', 'basic.kubun1': 'A', 'basic.amount': '1,040,000' });
    expect(sheet!['spouse.name']).toBeUndefined();
  });
  it('配偶者控除', () => {
    const a = fx.family();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'spouse.name': '山田 太郎', 'spouse.total': '260,000', 'spouse.kubun2.2': '✓', 'spouse.kubun2': '②', 'spouse.deduction': '380,000' });
  });
  it('所得金額調整控除の要件と該当者', () => {
    const a = fx.highIncome();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'adj.check.under23': '✓', 'adj.name': '山田 一郎', 'adj.relation': '長男' });
    // 合計所得 745万円は 655万円超 900万円以下の行 (様式の 3 行目)
    expect(sheet).toMatchObject({ 'basic.total': '7,450,000', 'basic.check.2': '✓', 'basic.amount': '620,000' });
    expect(sheet!['adj.fact']).toBeUndefined();
  });
  it('合計所得 0 円の該当者・配偶者・本人は「0」と書く', () => {
    const a = fx.highIncome();
    a.spouse.income = { salaryRevenue: 0, otherIncome: 0 };
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'adj.name': '山田 一郎', 'adj.total': '0', 'spouse.total': '0' });
    const b = fx.single();
    b.income.salaryRevenue = 500_000;
    const [s2] = kisoSheets(b, summarize(b));
    expect(s2!['basic.total']).toBe('0');
  });
  it('載らない人の所得欄は空のまま', () => {
    const a = fx.single();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet!['adj.total']).toBeUndefined();
    expect(sheet!['spouse.total']).toBeUndefined();
    expect(sheet!['tokutei.0.total']).toBeUndefined();
  });
  it('本人が特別障害者なら要件と★欄だけ', () => {
    const a = fx.highIncome();
    a.self.disability = 'special';
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'adj.check.selfSpecial': '✓', 'adj.fact': '特別障害者' });
    expect(sheet!['adj.name']).toBeUndefined();
  });
  it('特定親族', () => {
    const a = fx.student();
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'tokutei.0.name': '山田 三郎', 'tokutei.0.total': '760,000', 'tokutei.0.amount': '630,000' });
  });
  it.each(['single', 'family', 'highIncome', 'student'] as const)('%s の欄の値 (スナップショット)', (name) => {
    const a = fx[name]();
    expect(kisoSheets(a, summarize(a))).toMatchSnapshot();
  });
  it('PDF が作れる', async () => {
    const a = fx.family();
    const bytes = await renderForms([{ formId: 'kiso', layout: KISO_LAYOUT, sheets: kisoSheets(a, summarize(a)) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});

describe('kisoSheets 様式に無い元号', () => {
  it('令和生まれの配偶者でも止まらず、元号の印だけ省く', () => {
    const a = fx.family();
    a.spouse.birthDate = '2020-04-01';
    const [sheet] = kisoSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'spouse.birth.y': '2', 'spouse.birth.m': '4', 'spouse.birth.d': '1' });
    expect(Object.keys(sheet!).filter((k) => k.startsWith('spouse.birth.era.'))).toEqual([]);
  });
});
