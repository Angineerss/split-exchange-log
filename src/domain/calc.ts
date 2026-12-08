/**
 * 계산 규칙 (BR-03, FR-02). 모두 순수 함수.
 *
 * - 건별 환율   = krw ÷ foreign × 기준 단위 (JPY 100, EUR 1)
 * - 가중평균    = Σkrw ÷ Σforeign × 기준 단위  ← 건별 환율의 단순평균이 아니다
 * - 달성률      = Σforeign ÷ 목표 × 100 (100% 초과 가능)
 * - 남은 외화   = max(0, 목표 − Σforeign)
 * - 수단별 보유 = method별 Σforeign (null → 미분류)
 *
 * 부동소수 오차를 줄이려고 곱셈을 나눗셈보다 먼저 하고, 외화 합계는 최소 단위 정수로 더한다.
 */
import { CURRENCIES, fromMinor, toMinor } from './currency';
import { EXCHANGE_METHODS } from './types';
import type { Currency, ExchangeMethod, ExchangeRecord, Goal } from './types';

type Amounts = Pick<ExchangeRecord, 'krw' | 'foreign'>;

/** 건별 환율. 받은 외화가 0 이하이면 null (0으로 나누기 금지). */
export function recordRate(amounts: Amounts, currency: Currency): number | null {
  if (!(amounts.foreign > 0)) return null;
  return (amounts.krw * CURRENCIES[currency].rateBase) / amounts.foreign;
}

/** 화면·CSV에 보여 줄 건별 환율: 입력한 환율이 있으면 그 값, 없으면(예전 기록) krw·foreign으로 계산 */
export function displayRate(record: Amounts & { rate?: number }, currency: Currency): number | null {
  return record.rate ?? recordRate(record, currency);
}

/** 낸 원화 합계 (원) */
export function sumKrw(records: readonly Amounts[]): number {
  return records.reduce((sum, r) => sum + r.krw, 0);
}

function sumForeignMinor(records: readonly Amounts[], currency: Currency): number {
  return records.reduce((sum, r) => sum + toMinor(r.foreign, currency), 0);
}

/** 받은 외화 합계 */
export function sumForeign(records: readonly Amounts[], currency: Currency): number {
  return fromMinor(sumForeignMinor(records, currency), currency);
}

/** 가중평균 환율. 기록이 없으면 null. */
export function weightedAverageRate(records: readonly Amounts[], currency: Currency): number | null {
  const foreign = sumForeign(records, currency);
  if (!(foreign > 0)) return null;
  return (sumKrw(records) * CURRENCIES[currency].rateBase) / foreign;
}

/** 요약 카드 4개(F-03)에 필요한 값 */
export interface SummaryValues {
  kind: 'ok';
  recordCount: number;
  totalKrw: number;
  /** 누적 외화 */
  totalForeign: number;
  /** 가중평균 환율 (원/기준 단위) */
  weightedRate: number;
  /** 달성률(%). 100을 넘을 수 있다. */
  achievementPct: number;
  /** 남은 외화. 목표를 넘기면 0 */
  remaining: number;
  /** 누적 ≥ 목표 */
  reached: boolean;
  /** 누적 > 목표 ("목표 초과" 표시) */
  exceeded: boolean;
}

/** 기록 0건이면 계산하지 않고 'empty'를 돌려준다 (FR-02 예외). */
export type Summary = { kind: 'empty' } | SummaryValues;

export function summarize(records: readonly Amounts[], goal: Goal): Summary {
  const { currency } = goal;
  const foreignMinor = sumForeignMinor(records, currency);
  const targetMinor = toMinor(goal.targetAmount, currency);
  // 기록 0건이면 계산하지 않는다. (비정상 목표 0은 검증 단계에서 막히지만 0으로 나누기를 한 번 더 막아 둔다.)
  if (records.length === 0 || foreignMinor <= 0 || targetMinor <= 0) {
    return { kind: 'empty' };
  }
  const totalKrw = sumKrw(records);
  const totalForeign = fromMinor(foreignMinor, currency);
  return {
    kind: 'ok',
    recordCount: records.length,
    totalKrw,
    totalForeign,
    weightedRate: (totalKrw * CURRENCIES[currency].rateBase) / totalForeign,
    achievementPct: (foreignMinor * 100) / targetMinor,
    remaining: fromMinor(Math.max(0, targetMinor - foreignMinor), currency),
    reached: foreignMinor >= targetMinor,
    exceeded: foreignMinor > targetMinor,
  };
}

/** 수단별 보유 외화의 키. 태그가 없는 기록은 'unclassified' */
export type MethodKey = ExchangeMethod | 'unclassified';

/**
 * 수단별 보유 외화 (F-11). 보여 주기용 집계일 뿐이며,
 * 가중평균 환율은 항상 전체 기록으로 계산한다(수단별로 나누지 않는다).
 */
export function holdingsByMethod(
  records: readonly Pick<ExchangeRecord, 'foreign' | 'method'>[],
  currency: Currency,
): Record<MethodKey, number> {
  const minor = sumMinorByMethod(records, currency);
  return {
    travel_card: fromMinor(minor.travel_card, currency),
    bank_cash: fromMinor(minor.bank_cash, currency),
    account: fromMinor(minor.account, currency),
    unclassified: fromMinor(minor.unclassified, currency),
  };
}

function sumMinorByMethod(
  records: readonly Pick<ExchangeRecord, 'foreign' | 'method'>[],
  currency: Currency,
): Record<MethodKey, number> {
  const minor: Record<MethodKey, number> = { travel_card: 0, bank_cash: 0, account: 0, unclassified: 0 };
  for (const r of records) {
    minor[r.method ?? 'unclassified'] += toMinor(r.foreign, currency);
  }
  return minor;
}

/** 화면 순서: 카드 → 현금 → 계좌 → 미분류 */
export const METHOD_KEYS: readonly MethodKey[] = [...EXCHANGE_METHODS, 'unclassified'];

export interface HoldingRow {
  key: MethodKey;
  amount: number;
  /** 전체 누적 외화 중 비중(%) */
  sharePct: number;
}

/**
 * F-11 화면용: 보유 외화가 있는 수단만, 비중과 함께. 기록이 없으면 빈 배열.
 * 비중도 최소 단위 정수로 계산해 합계 오차를 줄인다.
 */
export function holdingRows(
  records: readonly Pick<ExchangeRecord, 'foreign' | 'method'>[],
  currency: Currency,
): HoldingRow[] {
  const minor = sumMinorByMethod(records, currency);
  const total = METHOD_KEYS.reduce((sum, k) => sum + minor[k], 0);
  if (total <= 0) return [];
  return METHOD_KEYS.filter((k) => minor[k] > 0).map((key) => ({
    key,
    amount: fromMinor(minor[key], currency),
    sharePct: (minor[key] * 100) / total,
  }));
}
