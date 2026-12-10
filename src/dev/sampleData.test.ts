import { describe, expect, it } from 'vitest';
import { summarize } from '../domain/calc';
import { isRateSuspicious } from '../domain/validate';
import { manySampleData } from './sampleData';

describe('manySampleData (예시 8건)', () => {
  const data = manySampleData(new Date('2026-12-10T00:00:00.000Z'));

  it('목표 300,000엔, 누적 245,000엔 → 진행 중', () => {
    const s = summarize(data.records, data.goal!);
    expect(s.kind).toBe('ok');
    if (s.kind !== 'ok') return;
    expect(s.totalForeign).toBe(245_000);
    expect(s.remaining).toBe(55_000);
    expect(s.achievementPct).toBeCloseTo((245_000 * 100) / 300_000, 9);
  });

  it('원화 = 외화 × 환율 ÷ 100 이 정수, 환율 경고 없음, 수단 3가지', () => {
    for (const r of data.records) {
      expect(Number.isInteger(r.krw)).toBe(true);
      expect(r.krw).toBe(Math.round((r.foreign * r.rate!) / 100));
      expect(isRateSuspicious(r, 'JPY')).toBe(false);
    }
    expect(new Set(data.records.map((r) => r.method))).toEqual(new Set(['travel_card', 'bank_cash', 'account']));
  });

  it('날짜는 모두 오늘(2026-12-10) 이전', () => {
    expect(data.records.every((r) => r.date <= '2026-12-10')).toBe(true);
  });
});
