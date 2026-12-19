import { describe, it, expect } from 'vitest';
import { CASES, IMAGE_PAIRS, myNumber } from './cases';
import { FORM_IDS, buildResult, flatten } from './build';
import { isValidMyNumber } from '../../src/flow/validation';

describe('答えの組', () => {
  it('名前はファイル名に使える形で、重ならない', () => {
    const names = CASES.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    for (const n of names) expect(n).toMatch(/^[a-z0-9-]+$/);
    expect(names.length).toBeGreaterThanOrEqual(20);
  });
  it('myNumber は検査を通る番号を作る', () => {
    expect(isValidMyNumber(myNumber('10000000001'))).toBe(true);
    expect(() => myNumber('123')).toThrow();
  });
  it.each(CASES.map((c) => [c.name, c] as const))('%s は入力の検査を通り、4 つの様式の欄が出る', (_name, c) => {
    const r = buildResult(c);
    expect(Object.values(r.steps.errors).flat()).toEqual([]);
    expect(Object.keys(r.forms)).toEqual(FORM_IDS);
    for (const id of FORM_IDS) expect(r.forms[id].sheets.length).toBeGreaterThanOrEqual(1);
    // JSON にして戻しても同じ (Infinity や undefined が混ざっていない)
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
  });
  it('枚数が増える組がある (続きの紙の比較に使う)', () => {
    const sheets = (name: string, form: (typeof FORM_IDS)[number]) => buildResult(CASES.find((c) => c.name === name)!).forms[form].sheets.length;
    expect(sheets('many-relatives', 'fuyo2026')).toBe(2);
    expect(sheets('many-relatives', 'fuyo2027')).toBe(2);
    expect(sheets('many-tokutei', 'kiso')).toBe(2);
    expect(sheets('hoken-two-sheets', 'hoken')).toBe(2);
  });
  it('画像で比べる組は、実在する組と枚数を指す', () => {
    expect(IMAGE_PAIRS).toHaveLength(5);
    for (const p of IMAGE_PAIRS) {
      const c = CASES.find((x) => x.name === p.case);
      expect(c, p.case).toBeDefined();
      expect(buildResult(c!).forms[p.form].sheets[p.sheet], `${p.case} ${p.form}`).toBeDefined();
    }
  });
});

describe('flatten', () => {
  it('入れ子と配列をドットのキーにする', () => {
    expect(flatten({ a: { b: 1 }, c: [{ d: 'x' }], e: null, f: [] })).toEqual({ 'a.b': 1, 'c.length': 1, 'c.0.d': 'x', e: null, 'f.length': 0 });
  });
});
