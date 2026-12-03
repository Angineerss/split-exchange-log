import { describe, expect, it } from 'vitest';
import { formatForeign, formatKrw, formatPercent, formatRate, rateParts } from './format';

describe('표시 형식', () => {
  it('금액은 천 단위 구분 기호를 쓴다', () => {
    expect(formatKrw(450_000)).toBe('450,000원');
    expect(formatForeign(1_234_567, 'JPY')).toBe('1,234,567엔');
    expect(formatForeign(1_234.5, 'EUR')).toBe('1,234.50유로');
  });

  it('환율은 소수 둘째 자리 + JPY 원/100엔, EUR 원/유로', () => {
    expect(formatRate(920, 'JPY')).toBe('920.00원/100엔');
    expect(formatRate(1_584.158, 'EUR')).toBe('1,584.16원/유로');
    expect(rateParts(920, 'JPY')).toEqual({ value: '920.00', unit: '원/100엔' });
  });

  it('달성률은 소수 첫째 자리까지 내림', () => {
    expect(formatPercent(100)).toBe('100%');
    expect(formatPercent(58)).toBe('58%');
    expect(formatPercent(66.666)).toBe('66.6%');
    expect(formatPercent(99.96)).toBe('99.9%');
    expect(formatPercent(120)).toBe('120%');
  });
});
