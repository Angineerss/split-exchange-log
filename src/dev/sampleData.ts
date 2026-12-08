/**
 * 시연·검증용 예시 데이터 (요구사항정의서 FR-02 검증 기준).
 * 목표 100,000엔 + 기록 2건(450,000원/50,000엔, 470,000원/50,000엔)
 * → 누적 100,000엔, 가중평균 920.00원/100엔, 달성률 100%, 남은 0엔
 * 환전 수단은 꼭 고르게 바뀌어서 카드·현금으로 넣어 둔다 (보유 형태 막대 시연용).
 */
import type { AppData } from '../domain/types';

export function fr02SampleData(now: Date = new Date()): AppData {
  const createdAt = now.toISOString();
  return {
    version: 1,
    goal: { currency: 'JPY', targetAmount: 100_000 },
    records: [
      { id: 'sample-1', date: '2026-11-02', krw: 450_000, foreign: 50_000, method: 'travel_card', createdAt },
      { id: 'sample-2', date: '2026-11-16', krw: 470_000, foreign: 50_000, method: 'bank_cash', createdAt },
    ],
  };
}
