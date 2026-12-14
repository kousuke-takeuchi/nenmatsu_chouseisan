import { describe, it, expect } from 'vitest';
import { fuyoSheets, FUYO_LAYOUTS } from './fuyo';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import { summarize } from '../domain/deductions';
import { newRelative } from '../model/answers';
import * as fx from './fixtures';

describe('fuyoSheets 2026', () => {
  it('源泉控除対象配偶者、控除対象扶養親族、16歳未満は住民税欄', () => {
    const a = fx.family();
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({
      'self.name': '山田 花子',
      'self.postal': '100 0001',
      'self.spouse.yes': '○',
      'a.name': '山田 太郎',
      'a.total': '260,000',
      'b.0.name': '山田 一郎',
      'b.0.relation': '長男',
      'jumin.0.name': '山田 二郎',
    });
    expect(sheet!['b.1.name']).toBeUndefined();
    expect(sheet!['self.spouse.no']).toBeUndefined();
  });
  it('合計所得 0 円の配偶者・扶養親族・16歳未満は「0」と書き、載らない行は空', () => {
    const a = fx.family();
    a.spouse.income = { salaryRevenue: 0, otherIncome: 0 };
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'a.total': '0', 'b.0.total': '0', 'jumin.0.total': '0' });
    expect(sheet!['b.1.total']).toBeUndefined();
    expect(sheet!['jumin.1.total']).toBeUndefined();
  });
  it('配偶者の所得が 95万円を超えると A 欄に書かない', () => {
    const a = fx.family();
    a.spouse.income.salaryRevenue = 2_000_000;
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet!['self.spouse.yes']).toBe('○');
    expect(sheet!['a.name']).toBeUndefined();
  });
  it('配偶者がいなければ「無」に○', () => {
    const a = fx.single();
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'self.spouse.no': '○' });
  });
  it('特定扶養と同居老親等の印', () => {
    const a = fx.single();
    a.relatives = [
      { ...newRelative(), id: 't', name: '学生', relationLabel: '長女', birthDate: '2005-04-01' },
      { ...newRelative(), id: 'p', name: '父', relationKind: 'parent', relationLabel: '父', birthDate: '1950-04-01' },
    ];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.tokutei': '✓', 'b.1.elderly.dokyo': '✓' });
  });
  it('所得 100万円以下の特定親族は源泉控除対象親族として B 欄に入れる (100万円超は入れない)', () => {
    const a = fx.single();
    a.relatives = [
      { ...newRelative(), id: 's', name: '学生', relationLabel: '長女', birthDate: '2005-04-01', income: { salaryRevenue: 1_500_000, otherIncome: 0 } },
      { ...newRelative(), id: 'u', name: '学生2', relationLabel: '二女', birthDate: '2006-04-01', income: { salaryRevenue: 1_800_000, otherIncome: 0 } },
    ];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.name': '学生', 'b.0.tokuteiShinzoku': '✓', 'b.0.total': '760,000' });
    expect(sheet!['b.0.tokutei']).toBeUndefined();
    expect(sheet!['b.1.name']).toBeUndefined();
  });
  it('非居住者の親族は 30歳未満なら年齢の項目にチェック、30歳以上 70歳未満は手書きに残す', () => {
    const a = fx.single();
    a.relatives = [
      { ...newRelative(), id: 'y', name: '若い', relationLabel: '長男', birthDate: '2000-04-01', nonResident: true, cohabiting: false, address: '米国' },
      { ...newRelative(), id: 'm', name: '中年', relationKind: 'sibling', relationLabel: '兄', birthDate: '1980-04-01', nonResident: true, cohabiting: false },
    ];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.nonResident.age': '✓', 'b.0.address': '米国' });
    expect(Object.keys(sheet!).filter((k) => k.startsWith('b.1.nonResident'))).toEqual([]);
  });
  it('特定親族の合計所得がちょうど 100万円なら B 欄に入る', () => {
    const a = fx.single();
    a.relatives = [{ ...newRelative(), id: 'e', name: '学生', relationLabel: '長女', birthDate: '2005-04-01', income: { salaryRevenue: 0, otherIncome: 1_000_000 } }];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.name': '学生', 'b.0.tokuteiShinzoku': '✓', 'b.0.total': '1,000,000' });
  });
  it('非居住者で 70歳以上の親族は年齢の項目にチェック', () => {
    const a = fx.single();
    a.relatives = [{ ...newRelative(), id: 'o', name: '祖父', relationKind: 'parent', relationLabel: '祖父', birthDate: '1950-04-01', nonResident: true, cohabiting: false, address: '米国' }];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'b.0.name': '祖父', 'b.0.nonResident.age': '✓' });
  });
  it('異動の記載は令和8年分にだけ書く', () => {
    const a = fx.family();
    a.relatives[0]!.changeNote = '令和8年5月 同居';
    const [s26] = fuyoSheets(a, summarize(a), 2026);
    const [s27] = fuyoSheets(a, summarize(a), 2027);
    expect(JSON.stringify(s26)).toContain('令和8年5月 同居');
    expect(JSON.stringify(s27)).not.toContain('令和8年5月 同居');
    expect(Object.keys(s27!).filter((k) => k.endsWith('.change'))).toEqual([]);
  });
  it('障害者の欄', () => {
    const a = fx.single();
    a.self.disability = 'general';
    a.relatives = [{ ...newRelative(), id: 'd', name: '子', relationLabel: '長男', birthDate: '2000-04-01', disability: 'special' }];
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'c.disabled': '✓', 'c.disabled.self': '✓', 'c.cohabSpecial.dependents': '1', 'c.detail': '本人 障害者、長男 特別障害者' });
  });
  it('寡婦・ひとり親・勤労学生は控除が受けられるときにチェック', () => {
    const a = fx.single();
    a.income.salaryRevenue = 1_500_000; // 給与所得 85万円: 勤労学生の 89万円以下
    a.self.widowStatus = 'singleParent';
    a.self.workingStudent = true;
    const s = summarize(a);
    expect(s.selfPersonal.singleParent).toBeGreaterThan(0);
    expect(s.selfPersonal.workingStudent).toBeGreaterThan(0);
    const [sheet] = fuyoSheets(a, s, 2026);
    expect(sheet).toMatchObject({ 'c.singleParent': '✓', 'c.student': '✓', 'c.detail': '本人 勤労学生' });
    expect(sheet!['c.disabled']).toBeUndefined();
  });
  it('寡婦も控除が受けられるときにチェック', () => {
    const a = fx.single();
    a.self.widowStatus = 'widow';
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(sheet).toMatchObject({ 'c.widow': '✓' });
  });
  it('所得要件を超えると寡婦・ひとり親・勤労学生の印を付けない (計算と揃える)', () => {
    for (const year of [2026, 2027] as const) {
      const a = fx.single();
      a.income.salaryRevenue = 9_000_000; // 合計所得 500万円超・89万円超
      a.self.workingStudent = true;
      for (const status of ['widow', 'singleParent'] as const) {
        a.self.widowStatus = status;
        const s = summarize(a);
        expect(s.selfPersonal.widow + s.selfPersonal.singleParent + s.selfPersonal.workingStudent).toBe(0);
        const [sheet] = fuyoSheets(a, s, year);
        expect(sheet!['c.widow']).toBeUndefined();
        expect(sheet!['c.singleParent']).toBeUndefined();
        expect(sheet!['c.student']).toBeUndefined();
        expect(sheet!['c.detail'] ?? '').not.toContain('勤労学生');
      }
    }
  });
  it('勤労学生は給与以外の所得が 10万円を超えると印を付けない', () => {
    const a = fx.single();
    a.income.salaryRevenue = 1_000_000;
    a.income.otherIncome = 100_001;
    a.self.workingStudent = true;
    const s = summarize(a);
    expect(s.selfPersonal.workingStudent).toBe(0);
    const [sheet] = fuyoSheets(a, s, 2026);
    expect(sheet!['c.student']).toBeUndefined();
  });
  it('マイナンバーを入れない設定なら個人番号を書かない', () => {
    const a = fx.family();
    a.options.includeMyNumber = false;
    const [sheet] = fuyoSheets(a, summarize(a), 2026);
    expect(Object.keys(sheet!).filter((k) => k.endsWith('myNumber'))).toEqual([]);
  });
  it('扶養親族が行数を超えたら 2 部目に続ける', () => {
    const a = fx.single();
    for (let i = 0; i < 9; i++) a.relatives.push({ ...newRelative(), id: `k${i}`, name: `子${i}`, birthDate: '2008-06-01' });
    const sheets = fuyoSheets(a, summarize(a), 2026);
    expect(sheets.length).toBe(3);
    expect(sheets[2]).toMatchObject({ 'b.0.name': '子8', 'self.name': '山田 花子' });
  });
  it('family の欄の値 (スナップショット)', () => {
    const a = fx.family();
    expect(fuyoSheets(a, summarize(a), 2026)).toMatchSnapshot();
  });
  it('令和8年分だけ、62万円で判定した旨の注記がある', () => {
    expect(FUYO_LAYOUTS[2026].footnote?.lines.join('')).toContain('62万円');
    expect(FUYO_LAYOUTS[2027].footnote?.lines.join('')).not.toContain('62万円');
  });
  it('PDF が作れる', async () => {
    const a = fx.family();
    const bytes = await renderForms([{ formId: 'fuyo2026', layout: FUYO_LAYOUTS[2026], sheets: fuyoSheets(a, summarize(a), 2026) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});

describe('fuyoSheets 2027', () => {
  it('年齢を 2027 年末で判定し直す (2008-06-01 生まれは特定扶養になる)', () => {
    const a = fx.single();
    a.relatives = [{ ...newRelative(), id: 'k', name: '子', relationLabel: '長男', birthDate: '2008-06-01' }];
    const [sheet] = fuyoSheets(a, summarize(a), 2027);
    expect(sheet).toMatchObject({ 'b.0.tokutei': '✓' });
    const [s26] = fuyoSheets(a, summarize(a), 2026);
    expect(s26!['b.0.tokutei']).toBeUndefined();
  });
  it('PDF が作れる', async () => {
    const a = fx.family();
    const bytes = await renderForms([{ formId: 'fuyo2027', layout: FUYO_LAYOUTS[2027], sheets: fuyoSheets(a, summarize(a), 2027) }], nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});

describe('fuyoSheets 様式に無い元号', () => {
  it('令和生まれの配偶者でも令和8年分・令和9年分とも止まらない', () => {
    const a = fx.family();
    a.spouse.birthDate = '2020-04-01';
    for (const year of [2026, 2027] as const) {
      const [sheet] = fuyoSheets(a, summarize(a), year);
      expect(sheet).toMatchObject({ 'a.birth.y': '2', 'a.birth.m': '4', 'a.birth.d': '1' });
      expect(Object.keys(sheet!).filter((k) => k.startsWith('a.birth.era.'))).toEqual([]);
    }
  });
});
