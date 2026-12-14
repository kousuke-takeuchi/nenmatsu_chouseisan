import { describe, it, expect } from 'vitest';
import { summarize } from './deductions';
import { emptyAnswers, newRelative, newLifePolicy } from '../model/answers';
import type { Answers } from './types';

function base(): Answers {
  const a = emptyAnswers();
  a.self.name = '山田 花子';
  a.self.birthDate = '1985-05-05';
  a.income.salaryRevenue = 5_000_000;
  return a;
}

describe('summarize', () => {
  it('独身: 基礎控除だけ', () => {
    const s = summarize(base());
    expect(s.self).toMatchObject({ salaryIncome: 3_560_000, adjustment: 0, total: 3_560_000, basic: 1_040_000, kubun1: 'A' });
    expect(s.spouse).toBeNull();
    expect(s.total).toBe(1_040_000);
    expect(s.outOfScope).toEqual([]);
  });

  it('配偶者と子2人', () => {
    const a = base();
    a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', birthDate: '1984-01-10', income: { salaryRevenue: 1_000_000, otherIncome: 0 } };
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2009-04-01' }); // 17歳 一般
    a.relatives.push({ ...newRelative(), name: '二郎', birthDate: '2016-04-01' }); // 10歳 年少
    const s = summarize(a);
    expect(s.spouse).toMatchObject({ kind: 'deduction', amount: 380_000, total: 260_000 });
    expect(s.relatives.map((r) => r.cls)).toEqual(['ippan', 'nensho']);
    expect(s.hasUnder23Dependent).toBe(true);
    expect(s.total).toBe(1_040_000 + 380_000 + 380_000);
  });

  it('高収入で23歳未満の子がいれば所得金額調整控除', () => {
    const a = base();
    a.income.salaryRevenue = 9_000_000;
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
    const s = summarize(a);
    expect(s.adjustment).toEqual({ eligible: true, reason: 'under23', relativeId: a.relatives[0]!.id });
    expect(s.self.adjustment).toBe(50_000);
    expect(s.self.total).toBe(7_050_000 - 50_000);
  });

  it('生命保険は23歳未満の扶養親族がいると上限 6万円', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
    a.lifePolicies.push({ ...newLifePolicy(), paid: 200_000 });
    expect(summarize(a).life.general.amount).toBe(60_000);
  });

  it('社会保険料と小規模企業共済等掛金は全額', () => {
    const a = base();
    a.socialInsurances.push({ id: 's', kind: '国民年金保険料', payee: '日本年金機構', burdenName: '山田 花子', paid: 210_000 });
    a.smallBusiness.ideco = 276_000;
    const s = summarize(a);
    expect(s.social).toBe(210_000);
    expect(s.smallBusiness).toBe(276_000);
  });

  it('給与 2,000万円超と乙欄は対象外', () => {
    const a = base();
    a.income.salaryRevenue = 20_000_001;
    a.options.isMainEmployer = false;
    expect(summarize(a).outOfScope).toHaveLength(2);
  });

  it('本人 1,000万円超で配偶者がいれば警告', () => {
    const a = base();
    a.income.salaryRevenue = 13_000_000;
    a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
    const s = summarize(a);
    expect(s.spouse?.amount).toBe(0);
    expect(s.warnings.some((w) => w.includes('1,000万円'))).toBe(true);
  });

  it('所得 58万円超 62万円以下の親族がいれば令和8年分の出し直しを勧める', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10', income: { salaryRevenue: 1_350_000, otherIncome: 0 } });
    expect(summarize(a).suggestFuyoR8).toBe(true);
  });

  it('異動の記載がある親族がいれば令和8年分の出し直しを勧める', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '三郎', birthDate: '2026-05-01', changeNote: '令和8年5月1日 出生' });
    expect(summarize(a).suggestFuyoR8).toBe(true);
  });

  it('所得 58万円超 62万円以下の配偶者だけなら出し直しを勧めない (配偶者は 95万円以下の判定で載っている)', () => {
    const a = base();
    a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10', income: { salaryRevenue: 1_350_000, otherIncome: 0 } };
    expect(summarize(a).spouse?.total).toBe(610_000);
    expect(summarize(a).suggestFuyoR8).toBe(false);
  });

  it('配偶者と、判定が変わる親族の両方がいれば勧める', () => {
    const a = base();
    a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10', income: { salaryRevenue: 1_350_000, otherIncome: 0 } };
    a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10', income: { salaryRevenue: 1_350_000, otherIncome: 0 } });
    expect(summarize(a).suggestFuyoR8).toBe(true);
  });

  it('所得 58万円以下の親族だけなら勧めない (年初の判定と変わらない)', () => {
    const a = base();
    a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10', income: { salaryRevenue: 1_230_000, otherIncome: 0 } });
    expect(summarize(a).suggestFuyoR8).toBe(false);
  });

  describe('お知らせ (notices)', () => {
    const child = () => ({ ...newRelative(), name: '一郎', relationKind: 'child' as const, birthDate: '2016-04-01' });
    const twice = '同じ子どもを夫婦の両方で扶養に入れることはできません';
    it('配偶者と子がいれば、警告ではなくお知らせに出す', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
      a.relatives.push(child());
      const s = summarize(a);
      expect(s.notices.some((x) => x.includes(twice))).toBe(true);
      expect(s.warnings.some((x) => x.includes(twice))).toBe(false);
    });
    it('子が 16 歳未満 (年少扶養親族) でも出す', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
      a.relatives.push({ ...child(), birthDate: '2024-04-01' });
      expect(summarize(a).relatives[0]!.cls).toBe('nensho');
      expect(summarize(a).notices.some((x) => x.includes(twice))).toBe(true);
    });
    it('子が所得が多くて扶養の対象外なら出さない', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
      a.relatives.push({ ...child(), birthDate: '2000-04-01', income: { salaryRevenue: 3_000_000, otherIncome: 0 } });
      expect(summarize(a).relatives[0]!.cls).toBe('excluded');
      expect(summarize(a).notices).toEqual([]);
    });
    it('配偶者がいなければ出さない', () => {
      const a = base();
      a.relatives.push(child());
      expect(summarize(a).notices).toEqual([]);
    });
    it('子でない親族だけなら出さない', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
      a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10' });
      expect(summarize(a).notices).toEqual([]);
    });
    it('続柄を選んでいない親族 (追加したばかり) では出さない', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10' };
      a.relatives.push({ ...newRelative(), name: '母', birthDate: '1960-01-10' });
      expect(a.relatives[0]!.relationKind).toBe('');
      expect(summarize(a).notices).toEqual([]);
    });
  });

  describe('所得金額調整控除の理由', () => {
    it('本人が特別障害者', () => {
      const a = base();
      a.income.salaryRevenue = 9_000_000;
      a.self.disability = 'special';
      expect(summarize(a).adjustment).toEqual({ eligible: true, reason: 'selfSpecial', relativeId: null });
    });
    it('同一生計配偶者が特別障害者', () => {
      const a = base();
      a.income.salaryRevenue = 9_000_000;
      a.spouse = { ...a.spouse, exists: true, birthDate: '1985-01-10', disability: 'special' };
      expect(summarize(a).adjustment).toEqual({ eligible: true, reason: 'spouseSpecial', relativeId: null });
    });
    it('扶養親族が特別障害者', () => {
      const a = base();
      a.income.salaryRevenue = 9_000_000;
      a.relatives.push({ ...newRelative(), name: '母', relationKind: 'parent', birthDate: '1960-01-10', disability: 'special' });
      expect(summarize(a).adjustment).toEqual({ eligible: true, reason: 'dependentSpecial', relativeId: a.relatives[0]!.id });
    });
    it('給与収入 850万円ちょうどは対象外、8,500,001円は対象', () => {
      const a = base();
      a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
      a.income.salaryRevenue = 8_500_000;
      expect(summarize(a).adjustment.eligible).toBe(false);
      expect(summarize(a).self.adjustment).toBe(0);
      a.income.salaryRevenue = 8_500_001;
      expect(summarize(a).adjustment).toMatchObject({ eligible: true, reason: 'under23' });
    });
  });

  describe('警告', () => {
    it('合計所得が 500万円を超えると寡婦控除・ひとり親控除の警告', () => {
      const a = base();
      a.income.salaryRevenue = 8_000_000;
      a.self.widowStatus = 'widow';
      const s = summarize(a);
      expect(s.selfPersonal.widow).toBe(0);
      expect(s.warnings.some((w) => w.includes('寡婦控除'))).toBe(true);
    });
    it('勤労学生控除の要件を外れると警告', () => {
      const a = base();
      a.self.workingStudent = true;
      const s = summarize(a);
      expect(s.selfPersonal.workingStudent).toBe(0);
      expect(s.warnings.some((w) => w.includes('勤労学生控除'))).toBe(true);
    });
    it('国外に住む 30〜69歳の扶養親族には確認の警告', () => {
      const a = base();
      a.relatives.push({ ...newRelative(), name: '兄', relationKind: 'sibling', birthDate: '1985-01-10', nonResident: true });
      expect(summarize(a).warnings.some((w) => w.includes('国外に住む兄さん'))).toBe(true);
    });
    it('同じ人を配偶者と扶養親族の両方に入れていれば警告 (氏名と生年月日が一致)', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', birthDate: '1984-01-10' };
      a.relatives.push({ ...newRelative(), name: '山田 太郎', relationKind: 'other', birthDate: '1984-01-10' });
      expect(summarize(a).warnings.some((w) => w.includes('配偶者と扶養親族の両方'))).toBe(true);
    });
    it('続柄が配偶者の親族がいれば警告', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', birthDate: '1984-01-10' };
      a.relatives.push({ ...newRelative(), name: '太郎', relationKind: 'other', relationLabel: '配偶者' });
      expect(summarize(a).warnings.some((w) => w.includes('配偶者と扶養親族の両方'))).toBe(true);
    });
    it('別人なら警告しない', () => {
      const a = base();
      a.spouse = { ...a.spouse, exists: true, name: '山田 太郎', birthDate: '1984-01-10' };
      a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2009-04-01' });
      expect(summarize(a).warnings.some((w) => w.includes('配偶者と扶養親族の両方'))).toBe(false);
    });
  });
});
