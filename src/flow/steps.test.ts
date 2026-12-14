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
});
