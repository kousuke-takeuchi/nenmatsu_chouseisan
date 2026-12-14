import { describe, it, expect } from 'vitest';
import { hokenSheets, HOKEN_LAYOUT } from './hoken';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import { newLifePolicy } from '../model/answers';
import * as fx from './fixtures';

describe('hokenSheets', () => {
  it('旧契約・介護医療・個人年金・地震・社会保険料・iDeCo', () => {
    const a = fx.oldPolicies();
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({
      'life.general.0.company': 'A生命',
      'life.general.0.era.old': '○',
      'life.general.oldSum': '120,000',
      'life.general.oldDed': '50,000',
      'life.general.amount': '50,000',
      'life.care.0.company': 'B生命',
      'life.care.sum': '50,000',
      'life.care.amount': '32,500',
      'life.pension.0.company': 'C生命',
      'life.pension.0.era.new': '○',
      'life.pension.0.start.y': '令27',
      'life.pension.0.start.m': '5',
      'life.pension.0.start.d': '5',
      'life.pension.newDed': '35,000',
      'life.pension.sum': '35,000',
      'life.pension.amount': '35,000',
      'life.total': '117,500',
      'eq.0.type.eq': '○',
      'eq.0.resident': '山田 太郎',
      'eq.1.resident': '山田 花子',
      'eq.1.type.old': '○',
      'eq.1.object': '（家財）',
      'eq.eqSum': '30,000',
      'eq.oldSum': '15,000',
      'eq.eqDed': '30,000',
      'eq.oldDed': '12,500',
      'eq.amount': '42,500',
      'social.0.kind': '国民年金保険料',
      'social.0.burden': '山田 一郎',
      'social.total': '210,120',
      'sb.ideco': '276,000',
      'sb.total': '276,000',
    });
    expect(sheet!['life.general.0.era.new']).toBeUndefined();
    expect(sheet!['life.general.newSum']).toBeUndefined();
    expect(sheet!['life.general.sum']).toBeUndefined(); // 旧だけなら ㋑ は ③ そのもの
    expect(sheet!['life.general.u23.no']).toBeUndefined(); // 一般の新契約が無いので有無は書かない
    expect(sheet!['life.u23.name']).toBeUndefined();
  });
  it('23歳未満の扶養親族の特例欄', () => {
    const a = fx.family();
    a.lifePolicies.push({ ...newLifePolicy(), id: 'x', company: 'A生命', paid: 100_000 });
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({
      'life.general.u23.yes': '○',
      'life.general.newSum': '100,000',
      'life.general.newDedU23': '55,000',
      'life.general.sumU23': '55,000',
      'life.general.amount': '55,000',
      'life.u23.kana': 'ヤマダ イチロウ',
      'life.u23.name': '山田 一郎',
      'life.u23.relation': '長男',
      'life.u23.total': '0', // 所得 0 円の人も欄に載るなら「0」と書く
      'life.u23.birth.era.H': '○',
      'life.u23.birth.y': '21',
      'life.u23.birth.m': '4',
      'life.u23.birth.d': '1',
    });
    expect(sheet!['life.general.newDed']).toBeUndefined(); // 式Ⅰの欄 (①) は使わない
    expect(sheet!['life.general.u23.no']).toBeUndefined();
    expect(sheet!['life.u23.address']).toBeUndefined(); // 同居
  });
  it('23歳未満の扶養親族がいなければ「無」に印をつけ、式Ⅰの欄に書く', () => {
    const a = fx.single();
    a.lifePolicies.push({ ...newLifePolicy(), id: 'x', company: 'A生命', paid: 100_000 });
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'life.general.u23.no': '○', 'life.general.newDed': '40,000', 'life.general.sum': '40,000', 'life.general.amount': '40,000' });
    expect(sheet!['life.general.u23.yes']).toBeUndefined();
    expect(sheet!['life.u23.name']).toBeUndefined();
  });
  it('区分は category だけで振り分け、隠れた era と支払開始日を使わない', () => {
    const a = fx.single();
    a.lifePolicies = [
      // 一般・旧から介護医療に変えた行: era が 'old' のまま残っている
      { ...newLifePolicy(), id: 'c', company: '介護生命', category: 'care', era: 'old', paid: 10_000 },
      // 個人年金から一般に変えた行: 支払開始日が残っている
      { ...newLifePolicy(), id: 'g', company: '一般生命', category: 'general', era: 'new', pensionStartDate: '2045-05-05', paid: 10_000 },
    ];
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet).toMatchObject({ 'life.care.0.company': '介護生命', 'life.general.0.company': '一般生命', 'life.general.0.era.new': '○' });
    expect(Object.keys(sheet!).filter((k) => k.startsWith('life.care.0.')).sort()).toEqual(['life.care.0.company', 'life.care.0.paid']);
    expect(Object.keys(sheet!).filter((k) => k.includes('.start.'))).toEqual([]);
    expect(sheet!['life.general.1.company']).toBeUndefined();
  });
  it('別居の23歳未満の扶養親族は住所を書く', () => {
    const a = fx.family();
    a.relatives[0]!.cohabiting = false;
    a.relatives[0]!.address = '大阪府大阪市北区1-1';
    a.lifePolicies.push({ ...newLifePolicy(), id: 'x', company: 'A生命', paid: 100_000 });
    const [sheet] = hokenSheets(a, summarize(a));
    expect(sheet!['life.u23.address']).toBe('大阪府大阪市北区1-1');
  });
  it('行が足りなければ 2 部目に続ける', () => {
    const a = fx.single();
    const n = 12;
    for (let i = 0; i < n; i++) a.lifePolicies.push({ ...newLifePolicy(), id: `p${i}`, company: `会社${i}`, paid: 1000 });
    const sheets = hokenSheets(a, summarize(a));
    expect(sheets.length).toBeGreaterThan(1);
    expect(sheets[1]!['life.general.0.company']).toBeDefined();
    expect(sheets[1]!['life.total']).toBeUndefined(); // 合計は 1 部目だけ
    expect(sheets[1]!['payer.name']).toBe('株式会社サンプル');
  });
  it('oldPolicies の欄の値 (スナップショット)', () => {
    const a = fx.oldPolicies();
    expect(hokenSheets(a, summarize(a))).toMatchSnapshot();
  });
  it('PDF が作れる', async () => {
    const a = fx.oldPolicies();
    const bytes = await renderForms([{ formId: 'hoken', layout: HOKEN_LAYOUT, sheets: hokenSheets(a, summarize(a)) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});
