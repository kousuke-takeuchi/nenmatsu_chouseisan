import { describe, it, expect } from 'vitest';
import { isValidMyNumber, isValidDate, birthDateError, BIRTH_DATE_MAX } from './validation';
import { ageAtYearEnd } from '../domain/age';

describe('isValidMyNumber', () => {
  it('チェックデジットが合えば true', () => {
    expect(isValidMyNumber('123456789018')).toBe(true);
  });
  it('チェックデジット違い、桁数違い、数字以外は false', () => {
    expect(isValidMyNumber('123456789010')).toBe(false);
    expect(isValidMyNumber('12345678901')).toBe(false);
    expect(isValidMyNumber('12345678901a')).toBe(false);
  });
});

describe('isValidDate', () => {
  it('YYYY-MM-DD の実在する日付だけ true', () => {
    expect(isValidDate('2026-12-31')).toBe(true);
    expect(isValidDate('2026-02-29')).toBe(false);
    expect(isValidDate('')).toBe(false);
  });
});

describe('birthDateError', () => {
  it('1900-01-01 から 2026-12-31 までは通す', () => {
    expect(birthDateError('1900-01-01', '配偶者')).toBeNull();
    expect(birthDateError('2026-12-31', '配偶者')).toBeNull();
    expect(BIRTH_DATE_MAX).toBe('2026-12-31');
  });
  it('未来の日付と 1900 年より前ははじく', () => {
    expect(birthDateError('2027-01-01', '配偶者')).toMatch(/^配偶者の生年月日が範囲外です/);
    expect(birthDateError('1899-12-31', '配偶者')).toMatch(/^配偶者の生年月日が範囲外です/);
  });
  it('形式が違えば入力を促す', () => {
    expect(birthDateError('', '長男')).toBe('長男の生年月日を入力してください');
  });
  it('通る日付なら 12 月 31 日時点の年齢は負にならない (minor T2)', () => {
    expect(ageAtYearEnd(BIRTH_DATE_MAX, 2026)).toBe(0);
    expect(ageAtYearEnd('2027-06-01', 2026)).toBeLessThan(0);
    expect(birthDateError('2027-06-01', '長男')).not.toBeNull();
  });
});
