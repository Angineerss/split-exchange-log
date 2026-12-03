import { describe, expect, it } from 'vitest';
import { fr02SampleData } from '../dev/sampleData';
import {
  holdingRows,
  holdingsByMethod,
  recordRate,
  sumForeign,
  summarize,
  weightedAverageRate,
} from './calc';
import { formatForeign, formatPercent, formatRate } from './format';
import type { ExchangeRecord, Goal } from './types';

let seq = 0;
function rec(krw: number, foreign: number, extra: Partial<ExchangeRecord> = {}): ExchangeRecord {
  seq += 1;
  return {
    id: `r${seq}`,
    date: '2026-11-01',
    krw,
    foreign,
    method: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    ...extra,
  };
}

const JPY_100K: Goal = { currency: 'JPY', targetAmount: 100_000 };

describe('FR-02 검증 기준 예시', () => {
  // 목표 100,000엔, 기록 (450,000원/50,000엔), (470,000원/50,000엔)
  const records = [rec(450_000, 50_000), rec(470_000, 50_000)];

  it('누적 100,000엔, 가중평균 920원/100엔, 달성률 100%, 남은 0엔', () => {
    const s = summarize(records, JPY_100K);
    expect(s.kind).toBe('ok');
    if (s.kind !== 'ok') return;
    expect(s.totalForeign).toBe(100_000);
    expect(s.totalKrw).toBe(920_000);
    expect(s.weightedRate).toBe(920);
    expect(s.achievementPct).toBe(100);
    expect(s.remaining).toBe(0);
    expect(s.reached).toBe(true);
    expect(s.exceeded).toBe(false);
  });

  it('화면 표시: 100,000엔 / 920.00원/100엔 / 100% / 0엔', () => {
    const s = summarize(records, JPY_100K);
    if (s.kind !== 'ok') throw new Error('summary should be ok');
    expect(formatForeign(s.totalForeign, 'JPY')).toBe('100,000엔');
    expect(formatRate(s.weightedRate, 'JPY')).toBe('920.00원/100엔');
    expect(formatPercent(s.achievementPct)).toBe('100%');
    expect(formatForeign(s.remaining, 'JPY')).toBe('0엔');
  });

  it('건별 환율은 각각 900원/100엔, 940원/100엔', () => {
    expect(recordRate(records[0], 'JPY')).toBe(900);
    expect(recordRate(records[1], 'JPY')).toBe(940);
  });

  it('개발용 "예시 데이터 넣기"도 같은 결과를 낸다', () => {
    const sample = fr02SampleData();
    if (sample.goal === null) throw new Error('sample goal missing');
    const s = summarize(sample.records, sample.goal);
    expect(s).toMatchObject({ kind: 'ok', totalForeign: 100_000, weightedRate: 920, achievementPct: 100, remaining: 0 });
  });
});

describe('기록 0건', () => {
  it('계산하지 않고 empty 상태를 돌려준다 (0으로 나누기 없음)', () => {
    expect(summarize([], JPY_100K)).toEqual({ kind: 'empty' });
    expect(weightedAverageRate([], 'JPY')).toBeNull();
    expect(sumForeign([], 'JPY')).toBe(0);
  });

  it('받은 외화가 0인 기록의 건별 환율은 null', () => {
    expect(recordRate({ krw: 100_000, foreign: 0 }, 'JPY')).toBeNull();
  });
});

describe('EUR 소수 금액', () => {
  const goal: Goal = { currency: 'EUR', targetAmount: 1_000 };
  const records = [rec(16_000, 10.1), rec(32_000, 20.2)];

  it('외화 합계에 부동소수 오차가 없다 (10.10 + 20.20 = 30.30)', () => {
    expect(10.1 + 20.2).not.toBe(30.3); // 그냥 더하면 30.299999999999997
    expect(sumForeign(records, 'EUR')).toBe(30.3);
  });

  it('가중평균·달성률·남은 외화를 유로 기준으로 계산한다', () => {
    const s = summarize(records, goal);
    if (s.kind !== 'ok') throw new Error('summary should be ok');
    expect(s.weightedRate).toBeCloseTo(48_000 / 30.3, 10);
    expect(formatRate(s.weightedRate, 'EUR')).toBe('1,584.16원/유로');
    expect(s.achievementPct).toBeCloseTo(3.03, 10);
    expect(s.remaining).toBe(969.7);
    expect(formatForeign(s.remaining, 'EUR')).toBe('969.70유로');
    expect(formatForeign(s.totalForeign, 'EUR')).toBe('30.30유로');
  });
});

describe('단순평균과 가중평균이 다른 경우', () => {
  // 1,000원/100엔으로 10,000엔, 900원/100엔으로 50,000엔
  const records = [rec(100_000, 10_000), rec(450_000, 50_000)];

  it('가중평균은 총 원화 ÷ 총 외화이며 건별 환율의 단순평균(950)이 아니다', () => {
    const rates = records.map((r) => recordRate(r, 'JPY') as number);
    const simpleAverage = (rates[0] + rates[1]) / 2;
    expect(simpleAverage).toBe(950);

    const weighted = weightedAverageRate(records, 'JPY');
    expect(weighted).toBeCloseTo(916.6667, 4); // 550,000 ÷ 60,000 × 100
    expect(weighted).not.toBeCloseTo(simpleAverage, 0);
    expect(formatRate(weighted as number, 'JPY')).toBe('916.67원/100엔');
  });
});

describe('목표 초과·미달', () => {
  it('목표를 넘기면 실제 %를 보여 주고 남은 외화는 0', () => {
    const goal: Goal = { currency: 'JPY', targetAmount: 50_000 };
    const s = summarize([rec(280_000, 30_000), rec(276_000, 30_000)], goal);
    if (s.kind !== 'ok') throw new Error('summary should be ok');
    expect(s.totalForeign).toBe(60_000);
    expect(s.achievementPct).toBe(120);
    expect(formatPercent(s.achievementPct)).toBe('120%');
    expect(s.remaining).toBe(0);
    expect(s.reached).toBe(true);
    expect(s.exceeded).toBe(true);
  });

  it('1엔 모자라면 달성으로 보지 않고 100%로 반올림해 보여 주지도 않는다', () => {
    const s = summarize([rec(919_990, 99_999)], JPY_100K);
    if (s.kind !== 'ok') throw new Error('summary should be ok');
    expect(s.reached).toBe(false);
    expect(s.remaining).toBe(1);
    expect(formatPercent(s.achievementPct)).toBe('99.9%');
  });
});

describe('F-11 수단별 보유 외화', () => {
  // 현금(bank_cash) 20.20 + 카드(travel_card) 20.20 + 미분류 5.05 = 45.45유로, 계좌 0
  const records = [
    rec(16_000, 10.1, { method: 'bank_cash' }),
    rec(32_000, 20.2, { method: 'travel_card' }),
    rec(8_000, 5.05, { method: null }),
    rec(16_000, 10.1, { method: 'bank_cash' }),
  ];

  it('method별로 더하고, 태그가 없으면 미분류', () => {
    expect(holdingsByMethod(records, 'EUR')).toEqual({
      travel_card: 20.2,
      bank_cash: 20.2,
      account: 0,
      unclassified: 5.05,
    });
  });

  it('화면용 행: 보유가 있는 수단만 카드 → 현금 → 계좌 → 미분류 순서, 비중 합계 100%', () => {
    const rows = holdingRows(records, 'EUR');
    expect(rows.map((r) => [r.key, r.amount])).toEqual([
      ['travel_card', 20.2],
      ['bank_cash', 20.2],
      ['unclassified', 5.05],
    ]);
    expect(rows[0].sharePct).toBeCloseTo((2020 * 100) / 4545, 10);
    expect(rows.reduce((s, r) => s + r.sharePct, 0)).toBeCloseTo(100, 10);
  });

  it('계좌(account)도 따로 모은다', () => {
    const rows = holdingRows([rec(450_000, 50_000, { method: 'account' })], 'JPY');
    expect(rows).toEqual([{ key: 'account', amount: 50_000, sharePct: 100 }]);
  });

  it('기록이 없으면 빈 목록', () => {
    expect(holdingRows([], 'JPY')).toEqual([]);
  });

  it('가중평균은 수단과 관계없이 전체 기록으로 계산한다', () => {
    expect(weightedAverageRate(records, 'EUR')).toBeCloseTo(72_000 / 45.45, 10);
  });
});
