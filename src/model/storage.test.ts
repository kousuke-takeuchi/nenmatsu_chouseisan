import { describe, it, expect } from 'vitest';
import { emptyAnswers, newRelative } from './answers';
import { summarize } from '../domain/deductions';
import { parseAnswers, loadAnswers, saveAnswers, exportAnswers, STORAGE_KEY } from './storage';

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
}

describe('storage', () => {
  it('何も保存されていなければ空の回答', () => {
    const r = loadAnswers(memoryStorage());
    expect(r).toEqual({ ok: true, answers: emptyAnswers() });
  });
  it('保存したものを読み戻せる', () => {
    const s = memoryStorage();
    const a = emptyAnswers();
    a.self.name = '山田 花子';
    a.relatives.push({ ...newRelative(), name: '山田 一郎' });
    saveAnswers(s, a);
    expect(s.m.has(STORAGE_KEY)).toBe(true);
    const r = loadAnswers(s);
    expect(r.ok && r.answers.self.name).toBe('山田 花子');
    expect(r.ok && r.answers.relatives[0]?.name).toBe('山田 一郎');
  });
  it('書き出した JSON を読み込める', () => {
    const a = emptyAnswers();
    a.company.name = '株式会社テスト';
    expect(parseAnswers(exportAnswers(a))).toEqual({ ok: true, answers: a });
  });
  it('欠けている項目は既定値で埋める', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, self: { name: '甲' } }));
    expect(r.ok && r.answers.self.name).toBe('甲');
    expect(r.ok && r.answers.self.kana).toBe('');
    expect(r.ok && r.answers.relatives).toEqual([]);
  });
  it('壊れた JSON、版違い、年分違い、一覧が配列でないものは拒否する', () => {
    expect(parseAnswers('{').ok).toBe(false);
    expect(parseAnswers('[]').ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 2, taxYear: 2026 })).ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2025 })).ok).toBe(false);
    expect(parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, relatives: {} })).ok).toBe(false);
  });
  it('欠けた一覧の要素は既定値で補われ、集計が落ちない', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, relatives: [{ id: 'x', name: 'a' }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.answers.relatives[0]).toMatchObject({ id: 'x', name: 'a', birthDate: '', income: { salaryRevenue: 0, otherIncome: 0 } });
    expect(() => summarize(r.answers)).not.toThrow();
  });
  it('地震保険の要素に residentName が無ければ空文字で補う', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, earthquakePolicies: [{ id: 'e', company: 'D損保', location: '東京都' }] }));
    expect(r.ok && r.answers.earthquakePolicies[0]).toMatchObject({ company: 'D損保', residentName: '' });
    expect(r.ok && r.answers.earthquakePolicies[0]).not.toHaveProperty('location');
  });
  it('一覧の要素がオブジェクトでなければ拒否し、日本語で理由を示す', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, relatives: [null] }));
    expect(r.ok).toBe(false);
    expect(!r.ok && r.error).toContain('親族の一覧');
    expect(parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, lifePolicies: [3] })).ok).toBe(false);
  });
  it('型の違う値は既定値に置き換える', () => {
    const r = parseAnswers(JSON.stringify({ schemaVersion: 1, taxYear: 2026, self: { name: 123, workingStudent: 'yes' }, options: { submitFuyoR8: true } }));
    expect(r.ok && r.answers.self.name).toBe('');
    expect(r.ok && r.answers.self.workingStudent).toBe(false);
    expect(r.ok && r.answers.options.submitFuyoR8).toBe(true);
  });
  it('newRelative は毎回違う id', () => {
    expect(newRelative().id).not.toBe(newRelative().id);
  });
  it('続柄が child の保存データはそのまま読め、続柄の無い古いデータは未選択として読む', () => {
    const a = emptyAnswers();
    a.relatives.push({ ...newRelative(), name: '一郎', relationKind: 'child' });
    const r = parseAnswers(exportAnswers(a));
    expect(r.ok && r.answers.relatives[0]!.relationKind).toBe('child');
    const old = JSON.parse(exportAnswers(a));
    delete old.relatives[0].relationKind;
    const r2 = parseAnswers(JSON.stringify(old));
    expect(r2.ok && r2.answers.relatives[0]!.relationKind).toBe('');
  });
});
