import { describe, it, expect } from 'vitest';
import { emptyAnswers, newRelative } from './answers';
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
  it('newRelative は毎回違う id', () => {
    expect(newRelative().id).not.toBe(newRelative().id);
  });
});
