import { describe, it, expect } from 'vitest';
import { put, putYen, putTotalIncome, putDate, capacity, chunk } from './fill';
import type { Layout, Sheet } from './types';

const box = { page: 0, x: 0, y: 0, w: 100, size: 8 };
const layout: Layout = {
  template: 't.pdf',
  fields: {
    name: box, amount: box, 'b.era.H': box, 'b.era.S': box, 'b.y': box, 'b.m': box, 'b.d': box,
    'row.0.name': box, 'row.1.name': box, 'row.2.name': box,
  },
};

describe('fill', () => {
  it('put は空を入れず、layout に無い欄は例外', () => {
    const s: Sheet = {};
    put(s, layout, 'name', '山田');
    put(s, layout, 'amount', '');
    expect(s).toEqual({ name: '山田' });
    expect(() => put(s, layout, 'nope', 'x')).toThrow(/nope/);
  });
  it('putYen は 3 桁区切り、0 は入れない', () => {
    const s: Sheet = {};
    putYen(s, layout, 'amount', 1234567);
    expect(s.amount).toBe('1,234,567');
    const s2: Sheet = {};
    putYen(s2, layout, 'amount', 0);
    expect(s2).toEqual({});
  });
  it('putTotalIncome は合計所得の見積額の欄で、0 円でも「0」と書く', () => {
    const s: Sheet = {};
    putTotalIncome(s, layout, 'amount', 0);
    expect(s).toEqual({ amount: '0' });
    putTotalIncome(s, layout, 'amount', 610_000);
    expect(s.amount).toBe('610,000');
  });
  it('putDate は元号に ○、年月日を分けて入れる', () => {
    const s: Sheet = {};
    putDate(s, layout, 'b', '2004-01-02');
    expect(s).toEqual({ 'b.era.H': '○', 'b.y': '16', 'b.m': '1', 'b.d': '2' });
  });
  it('putDate は layout に無い元号なら印だけ省き、年月日は書く', () => {
    const s: Sheet = {};
    putDate(s, layout, 'b', '2020-04-01');
    expect(s).toEqual({ 'b.y': '2', 'b.m': '4', 'b.d': '1' });
  });
  it('putDate も年月日の欄が無い接頭辞なら例外 (綴り違いを見逃さない)', () => {
    expect(() => putDate({}, layout, 'nope', '2004-01-02')).toThrow(/nope/);
  });
  it('capacity は行数を数える', () => {
    expect(capacity(layout, 'row')).toBe(3);
    expect(capacity(layout, 'none')).toBe(0);
  });
  it('chunk は分割し、空なら 1 枚', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 2)).toEqual([[]]);
  });
});
