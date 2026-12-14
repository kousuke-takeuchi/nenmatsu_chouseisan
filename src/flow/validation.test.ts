import { describe, it, expect } from 'vitest';
import { isValidMyNumber, isValidDate } from './validation';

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
