import { describe, it, expect } from 'vitest';
import { formEntries, buildOutputs, attachments } from './registry';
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
    const list = attachments(a);
    expect(list.some((x) => x.includes('A生命'))).toBe(true);
    expect(list.some((x) => x.includes('国民年金'))).toBe(true);
    expect(list.some((x) => x.includes('個人型確定拠出年金'))).toBe(true);
  });
  it('旧生命保険で 9,000円以下なら証明書は不要', () => {
    const a = fx.oldPolicies();
    a.lifePolicies[0]!.paid = 9_000;
    expect(attachments(a).some((x) => x.includes('A生命'))).toBe(false);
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
