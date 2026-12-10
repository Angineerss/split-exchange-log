/**
 * 시연·검증용 예시 데이터. 첫 화면 "예시 데이터로 둘러보기"와 "개발·시연용" 도구에서 불러온다.
 *
 * 1) fr02SampleData — 요구사항정의서 FR-02 검증 기준 그대로
 *    목표 100,000엔 + 기록 2건(450,000원/50,000엔, 470,000원/50,000엔)
 *    → 누적 100,000엔, 가중평균 920.00원/100엔, 달성률 100%, 남은 0엔
 *    환전 수단은 꼭 고르게 바뀌어서 카드·현금으로 넣어 둔다 (보유 형태 막대 시연용).
 *
 * 2) manySampleData — 여러 건을 넣었을 때의 화면 점검용 (목록 스크롤, 수단 3가지, 진행 중 상태)
 *    목표 300,000엔 + 기록 8건(카드 4 · 현금 2 · 계좌 2), 누적 245,000엔 → 달성률 81.6%(내림 표시), 남은 55,000엔
 *    받은 외화는 정수 엔이 되도록 환율과 원화를 맞춰 두었다 (원화 = 외화 × 환율 ÷ 100).
 */
import type { AppData, ExchangeMethod, ExchangeRecord } from '../domain/types';

export type SampleKind = 'fr02' | 'many';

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

/** [날짜, 받은 엔, 환율(원/100엔), 수단] */
const MANY: readonly [string, number, number, ExchangeMethod][] = [
  ['2026-10-06', 30_000, 905.0, 'travel_card'],
  ['2026-10-20', 50_000, 912.4, 'bank_cash'],
  ['2026-10-31', 20_000, 898.5, 'travel_card'],
  ['2026-11-02', 40_000, 900.0, 'account'],
  ['2026-11-13', 25_000, 921.6, 'travel_card'],
  ['2026-11-16', 30_000, 940.0, 'bank_cash'],
  ['2026-11-27', 15_000, 917.2, 'travel_card'],
  ['2026-12-04', 35_000, 924.8, 'account'],
];

export function manySampleData(now: Date = new Date()): AppData {
  const createdAt = now.toISOString();
  const records: ExchangeRecord[] = MANY.map(([date, foreign, rate, method], i) => ({
    id: `sample-many-${i + 1}`,
    date,
    krw: Math.round((foreign * rate) / 100),
    foreign,
    rate,
    method,
    createdAt,
  }));
  return { version: 1, goal: { currency: 'JPY', targetAmount: 300_000 }, records };
}

export function sampleData(kind: SampleKind, now: Date = new Date()): AppData {
  return kind === 'fr02' ? fr02SampleData(now) : manySampleData(now);
}
