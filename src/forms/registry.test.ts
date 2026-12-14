import { describe, it, expect } from 'vitest';
import { formEntries, buildOutputs, attachments, handwritingNotes } from './registry';
import { newRelative } from '../model/answers';
import { summarize } from '../domain/deductions';
import { renderForms } from './render';
import { nodeLoadAsset } from './testAssets';
import * as fx from './fixtures';

describe('registry', () => {
  it('独身で保険が無ければ保険料控除申告書は不要', () => {
    const a = fx.single();
    const e = formEntries(a, summarize(a));
    expect(e.find((x) => x.id === 'kiso')!.needed).toBe(true);
    expect(e.find((x) => x.id === 'hoken')!.needed).toBe(false);
    expect(e.find((x) => x.id === 'fuyo2026')!.needed).toBe(false);
  });
  it('家族がいて出し直すを選んだら令和8年分も要る', () => {
    const a = fx.family();
    a.options.submitFuyoR8 = true;
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'fuyo2026')!.needed).toBe(true);
  });
  it('配偶者・親族がいなければ、出し直すが true のままでも令和8年分は不要', () => {
    const a = fx.single();
    a.options.submitFuyoR8 = true;
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'fuyo2026')!.needed).toBe(false);
  });
  it('保険があれば保険料控除申告書が要る', () => {
    const a = fx.oldPolicies();
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'hoken')!.needed).toBe(true);
  });
  it('ファイル名', () => {
    const a = fx.single();
    expect(formEntries(a, summarize(a)).find((x) => x.id === 'kiso')!.fileName).toBe('年末調整_基礎控除申告書等_令和8年分.pdf');
  });
  it('添付する証明書', () => {
    const a = fx.oldPolicies();
    const list = attachments(a, summarize(a));
    expect(list.some((x) => x.includes('A生命'))).toBe(true);
    expect(list.some((x) => x.includes('国民年金'))).toBe(true);
    expect(list.some((x) => x.includes('個人型確定拠出年金'))).toBe(true);
  });
  it('旧生命保険で 9,000円以下なら証明書は不要', () => {
    const a = fx.oldPolicies();
    a.lifePolicies[0]!.paid = 9_000;
    expect(attachments(a, summarize(a)).some((x) => x.includes('A生命'))).toBe(false);
  });
  it('選んだ書類をまとめて 1 つの PDF にできる', async () => {
    const a = fx.oldPolicies();
    const s = summarize(a);
    const bytes = await renderForms(buildOutputs(['kiso', 'hoken'], a, s), nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
  it('令和8年分・9年分の扶養控除等申告書も出力できる', async () => {
    const a = fx.family();
    const bytes = await renderForms(buildOutputs(['fuyo2026', 'fuyo2027'], a, summarize(a)), nodeLoadAsset);
    expect(bytes.length).toBeGreaterThan(10_000);
  });
});

describe('添付書類: 国外に住む親族', () => {
  const kinship = '親族関係書類';
  const remit = '送金関係書類 (38万円以上の送金をした場合など)';
  it('国外に住む親族がいれば親族関係書類と送金関係書類を出す', () => {
    const a = fx.family();
    a.relatives[0]!.nonResident = true;
    const list = attachments(a, summarize(a));
    expect(list).toContain(kinship);
    expect(list).toContain(remit);
    expect(list.filter((x) => x === kinship)).toHaveLength(1);
  });
  it('国外に住む配偶者でも、控除を受けるなら出す', () => {
    const a = fx.family();
    a.spouse.nonResident = true;
    expect(attachments(a, summarize(a))).toEqual(expect.arrayContaining([kinship, remit]));
  });
  it('国外に住む人がいなければ出さない', () => {
    const a = fx.family();
    expect(attachments(a, summarize(a))).not.toContain(kinship);
    expect(attachments(a, summarize(a))).not.toContain(remit);
  });
  it('国外に住む親族が控除の対象外 (所得が多い) なら出さない', () => {
    const a = fx.family();
    a.relatives[0]!.nonResident = true;
    a.relatives[0]!.income = { salaryRevenue: 3_000_000, otherIncome: 0 };
    expect(summarize(a).relatives[0]!.cls).toBe('excluded');
    expect(attachments(a, summarize(a))).not.toContain(kinship);
  });
  it('国外に住む 16 歳未満の親族だけなら出さない', () => {
    const a = fx.family();
    a.relatives[1]!.nonResident = true;
    expect(summarize(a).relatives[1]!.cls).toBe('nensho');
    expect(attachments(a, summarize(a))).not.toContain(kinship);
  });
  it('国外に住む 16 歳未満でも障害者控除を受けるなら出す', () => {
    const a = fx.family();
    a.relatives[1]!.nonResident = true;
    a.relatives[1]!.disability = 'general';
    expect(summarize(a).relatives[1]!.disabilityDeduction).toBeGreaterThan(0);
    expect(attachments(a, summarize(a))).toEqual(expect.arrayContaining([kinship, remit]));
  });
  it('国外に住む特定親族なら出す', () => {
    const a = fx.student();
    a.relatives[0]!.nonResident = true;
    expect(summarize(a).relatives[0]!.cls).toBe('tokuteiShinzoku');
    expect(attachments(a, summarize(a))).toEqual(expect.arrayContaining([kinship, remit]));
  });
  it('国外に住む配偶者が控除を受けない (所得が多い) なら出さない', () => {
    const a = fx.family();
    a.spouse.nonResident = true;
    a.spouse.income = { salaryRevenue: 3_000_000, otherIncome: 0 };
    expect(summarize(a).spouse!.kind).toBeNull();
    expect(attachments(a, summarize(a))).not.toContain(kinship);
  });
  it('国外に住む配偶者は、控除を受けなくても障害者控除の対象なら出す', () => {
    const a = fx.family();
    a.spouse.nonResident = true;
    a.spouse.income = { salaryRevenue: 1_300_000, otherIncome: 0 };
    a.spouse.disability = 'general';
    const s = summarize(a);
    expect(s.spouse!.disabilityDeduction).toBeGreaterThan(0);
    expect(attachments(a, s)).toContain(kinship);
  });
});

describe('印刷後に手書きするもの', () => {
  const disabilityNote = '障害者手帳の種類・交付年月日・等級などは、印刷後に手書きしてください';
  it('何も無ければ空', () => {
    const a = fx.family();
    expect(handwritingNotes(a, summarize(a))).toEqual([]);
  });
  it('国外に住む配偶者 (控除の欄に載る) には生計を一にする事実の案内', () => {
    const a = fx.family();
    a.spouse.nonResident = true;
    expect(handwritingNotes(a, summarize(a))).toEqual([
      '山田 太郎さんの『生計を一にする事実』(送金額など) は、印刷後に手書きしてください',
    ]);
  });
  it('配偶者が控除の欄に載らない (所得が多い) なら案内しない', () => {
    const a = fx.family();
    a.spouse.nonResident = true;
    a.spouse.income = { salaryRevenue: 3_000_000, otherIncome: 0 };
    expect(handwritingNotes(a, summarize(a))).toEqual([]);
  });
  it('国外に住む特定親族には生計を一にする事実の案内', () => {
    const a = fx.student();
    a.relatives[0]!.nonResident = true;
    expect(handwritingNotes(a, summarize(a))).toEqual([
      '山田 三郎さんの『生計を一にする事実』(送金額など) は、印刷後に手書きしてください',
    ]);
  });
  it('国外に住む 16 歳以上の扶養親族 (B 欄) にも生計を一にする事実の案内', () => {
    const a = fx.family();
    a.relatives[0]!.nonResident = true;
    expect(handwritingNotes(a, summarize(a))).toEqual([
      '山田 一郎さんの『生計を一にする事実』(送金額など) は、印刷後に手書きしてください',
    ]);
  });
  it('国外に住む 16 歳未満の子には生計を一にする事実の案内を出さない', () => {
    const a = fx.family();
    a.relatives[1]!.nonResident = true;
    expect(handwritingNotes(a, summarize(a))).toEqual([]);
  });
  it('障害者に当たる人 (本人・配偶者・扶養親族) がいれば手帳の案内を 1 つだけ出す', () => {
    const a = fx.family();
    a.self.disability = 'general';
    a.relatives[0]!.disability = 'special';
    expect(handwritingNotes(a, summarize(a))).toEqual([disabilityNote]);
    const b = fx.family();
    b.spouse.disability = 'special';
    expect(handwritingNotes(b, summarize(b))).toEqual([disabilityNote]);
  });
  it('控除の対象外の親族の障害では案内しない', () => {
    const a = fx.family();
    a.relatives[0]!.disability = 'general';
    a.relatives[0]!.income = { salaryRevenue: 3_000_000, otherIncome: 0 };
    expect(handwritingNotes(a, summarize(a))).toEqual([]);
  });
  it('国外に住む 30〜69 歳の扶養親族には区分を手書きする案内', () => {
    const a = fx.single();
    a.relatives = [{ ...newRelative(), name: '山田 次郎', relationKind: 'sibling', relationLabel: '弟', birthDate: '1985-01-10', nonResident: true }];
    expect(handwritingNotes(a, summarize(a))).toEqual([
      '山田 次郎さんの『生計を一にする事実』(送金額など) は、印刷後に手書きしてください',
      '山田 次郎さんが留学・障害者・38万円以上の送金のどれに当たるかを、印刷後に扶養控除等申告書の欄に手書きしてください',
    ]);
  });
  it('国外に住む 29 歳・70 歳の扶養親族には区分の案内を出さない (年齢で印が付く)', () => {
    const a = fx.single();
    a.relatives = [
      { ...newRelative(), name: '若', relationKind: 'sibling', birthDate: '1997-01-10', nonResident: true },
      { ...newRelative(), name: '老', relationKind: 'parent', birthDate: '1956-01-10', nonResident: true },
    ];
    const s = summarize(a);
    expect(s.relatives.map((r) => r.age)).toEqual([29, 70]);
    // 区分の案内は出さない。B 欄に載るので生計を一にする事実の案内だけが出る
    expect(handwritingNotes(a, s).some((x) => x.includes('留学'))).toBe(false);
    expect(handwritingNotes(a, s)).toHaveLength(2);
  });
});
