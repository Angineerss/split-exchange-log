import { describe, expect, it } from 'vitest';
import {
  describeData,
  formatDateTime,
  formatForeign,
  formatKrw,
  formatPercent,
  formatRate,
  rateParts,
} from './format';
import { formatKrwKorean, formatMonthDay } from './format';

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

  it('F-08 확인 창용 데이터 요약', () => {
    expect(describeData({ goal: null, records: [] })).toBe('목표 없음 · 기록 0건');
    const record = { id: 'a', date: '2026-11-01', krw: 16_000, foreign: 10.1, method: null, createdAt: '' };
    expect(describeData({ goal: { currency: 'EUR', targetAmount: 3000 }, records: [record] })).toBe(
      '목표 3,000.00유로 · 기록 1건',
    );
  });

  it('내보낸 시각은 기기 시간대 YYYY-MM-DD HH:mm, 읽을 수 없으면 null', () => {
    expect(formatDateTime(new Date(2026, 11, 3, 22, 5).toISOString())).toBe('2026-12-03 22:05');
    expect(formatDateTime('not a date')).toBeNull();
  });
});

describe('formatMonthDay', () => {
  it('월·일, 요일 붙이기', () => {
    expect(formatMonthDay('2026-11-02')).toBe('11월 2일');
    expect(formatMonthDay('2026-11-07', true)).toBe('11월 7일(토)');
    expect(formatMonthDay('2026-11-06', true)).toBe('11월 6일(금)');
  });
});

describe('formatKrwKorean', () => {
  it('만·억 단위로 읽기', () => {
    expect(formatKrwKorean(500_000)).toBe('50만 원');
    expect(formatKrwKorean(463_900)).toBe('46만 3,900원');
    expect(formatKrwKorean(9_000)).toBe('9,000원');
    expect(formatKrwKorean(120_000_000)).toBe('1억 2,000만 원');
    expect(formatKrwKorean(100_005_000)).toBe('1억 5,000원');
    expect(formatKrwKorean(12_345_678)).toBe('1,234만 5,678원');
  });
  it('0 이하·소수는 null', () => {
    expect(formatKrwKorean(0)).toBeNull();
    expect(formatKrwKorean(-5)).toBeNull();
    expect(formatKrwKorean(1.5)).toBeNull();
  });
});
