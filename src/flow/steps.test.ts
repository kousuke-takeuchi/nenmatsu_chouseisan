import { describe, it, expect } from 'vitest';
import { STEPS, visibleSteps, nextStepId, prevStepId } from './steps';
import { emptyAnswers, newRelative } from '../model/answers';
import { summarize } from '../domain/deductions';

describe('steps', () => {
  it('id は重複しない', () => {
    expect(new Set(STEPS.map((s) => s.id)).size).toBe(STEPS.length);
  });
  it('扶養親族がいなければ令和8年分の質問は出ない', () => {
    const a = emptyAnswers();
    expect(visibleSteps(a, summarize(a)).map((s) => s.id)).not.toContain('fuyoR8');
  });
  it('親族がいれば令和8年分の質問が出る', () => {
    const a = emptyAnswers();
    a.relatives.push(newRelative());
    expect(visibleSteps(a, summarize(a)).map((s) => s.id)).toContain('fuyoR8');
  });
  it('次と前に移動できる', () => {
    const a = emptyAnswers();
    const s = summarize(a);
    expect(nextStepId('intro', a, s)).toBe('company');
    expect(prevStepId('company', a, s)).toBe('intro');
    expect(nextStepId('review', a, s)).toBeNull();
  });
  it('本人の氏名が無ければ検査で止まる', () => {
    const a = emptyAnswers();
    expect(STEPS.find((s) => s.id === 'self')!.validate(a)).toContain('氏名を入力してください');
  });
  it('マイナンバーを書く設定で不正な番号ならエラー', () => {
    const a = emptyAnswers();
    a.options.includeMyNumber = true;
    a.self.myNumber = '123456789010';
    expect(STEPS.find((s) => s.id === 'self')!.validate(a)).toContain('あなたのマイナンバーが正しくありません');
  });
  it('本人・配偶者・親族の生年月日の範囲を検査する', () => {
    const a = emptyAnswers();
    const v = (id: string) => STEPS.find((s) => s.id === id)!.validate(a);
    a.self.birthDate = '2030-01-01';
    expect(v('self')).toContain('あなたの生年月日が範囲外です (1900年1月1日から2026年12月31日までの日付を入れてください)');
    a.spouse.exists = true;
    a.spouse.name = '山田 太郎';
    a.spouse.birthDate = '1890-05-05';
    expect(v('spouse').some((e) => e.startsWith('配偶者の生年月日が範囲外です'))).toBe(true);
    a.spouse.birthDate = '2020-04-01';
    expect(v('spouse')).toEqual([]);
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2027-06-01' });
    expect(v('relatives').some((e) => e.startsWith('一郎の生年月日が範囲外です'))).toBe(true);
  });
  it('親族の「あなたとの関係」を選んでいなければ検査で止まる', () => {
    const a = emptyAnswers();
    const v = () => STEPS.find((s) => s.id === 'relatives')!.validate(a);
    a.relatives.push({ ...newRelative(), name: '一郎', birthDate: '2016-04-01' });
    expect(v()).toContain('一郎の「あなたとの関係」を選んでください');
    a.relatives[0]!.relationKind = 'child';
    expect(v()).toEqual([]);
  });
});
