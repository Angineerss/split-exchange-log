/**
 * 기준환율 비교: 내가 환전한 환율 vs 그날의 매매기준율(한국수출입은행 고시). 모두 순수 함수.
 *
 * - 기준 비용   = 받은 외화 × 그날 기준환율 ÷ 기준 단위  (그 외화를 기준환율로 샀다면 냈을 원화)
 * - 더 낸 원화  = Σ낸 원화 − Σ기준 비용            (음수면 기준보다 싸게 바꾼 것)
 * - 차이(%)     = 더 낸 원화 ÷ Σ기준 비용 × 100
 * - 같은 날 기준환율(가중) = Σ기준 비용 ÷ Σ외화 × 기준 단위  ← 가중평균 환율과 같은 방식이라 그대로 맞대어 볼 수 있다
 *
 * 그날 고시가 없으면(주말·공휴일, 오전 11시 전) 가장 가까운 이전 영업일 값을 쓴다.
 */
import { CURRENCIES } from './currency';
import type { Currency, ExchangeRecord } from './types';

/** 날짜(YYYY-MM-DD) → 그날 기준환율. null은 "고시 없음", 키가 없으면 "아직 모름" */
export type RateTable = Readonly<Record<string, number | null>>;

/** 고시가 없을 때 며칠 전까지 거슬러 올라가 찾을지 (설·추석 연휴 대비) */
export const LOOKBACK_DAYS = 10;

const DAY_MS = 86_400_000;

function toTime(date: string): number {
  return Date.parse(`${date}T00:00:00Z`);
}

function fromTime(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return fromTime(toTime(date) + days * DAY_MS);
}

/** 토·일 (은행 고시가 없으므로 물어보지도 않는다) */
export function isWeekend(date: string): boolean {
  const day = new Date(toTime(date)).getUTCDay();
  return day === 0 || day === 6;
}

/** from~to(포함) 사이의 평일 */
export function weekdaysBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let t = toTime(from); t <= toTime(to); t += DAY_MS) {
    const d = fromTime(t);
    if (!isWeekend(d)) out.push(d);
  }
  return out;
}

/**
 * 비교에 필요한 날짜 목록(평일만, 오늘 이후 제외, 오름차순).
 * 각 기록일과, 그날 고시가 없을 때를 대비한 그 전 LOOKBACK_DAYS일.
 */
export function datesToFetch(records: readonly Pick<ExchangeRecord, 'date'>[], today: string): string[] {
  const dates = new Set<string>();
  for (const r of records) {
    if (r.date > today) continue;
    for (const d of weekdaysBetween(addDays(r.date, -LOOKBACK_DAYS), r.date)) dates.add(d);
  }
  return [...dates].sort();
}

export type RateLookup =
  | { kind: 'found'; date: string; rate: number }
  /** 표에 아직 없는 날짜가 있어 판단할 수 없음 */
  | { kind: 'unknown' }
  /** LOOKBACK_DAYS 안에 고시가 하나도 없음 */
  | { kind: 'none' };

/** date의 기준환율. 고시가 없으면 이전 영업일 값 */
export function rateOn(table: RateTable, date: string): RateLookup {
  for (let i = 0; i <= LOOKBACK_DAYS; i++) {
    const d = addDays(date, -i);
    if (isWeekend(d)) continue;
    if (!(d in table)) return { kind: 'unknown' };
    const rate = table[d];
    if (rate !== null) return { kind: 'found', date: d, rate };
  }
  return { kind: 'none' };
}

type CompareRecord = Pick<ExchangeRecord, 'id' | 'date' | 'krw' | 'foreign'>;

export interface RecordBenchmark {
  /** 비교에 쓴 기준환율과 그 고시일 (기록일이 휴일이면 이전 영업일) */
  benchDate: string;
  benchRate: number;
  /** 기준보다 더 낸 비율(%). 음수면 기준보다 싸게 바꿈 */
  diffPct: number;
}

export interface BenchmarkResult {
  /** 같은 날 기준환율의 가중평균 (가중평균 환율과 같은 단위) */
  benchRate: number;
  /** 기준보다 더 낸 원화 (음수면 아낀 원화) */
  extraKrw: number;
  diffPct: number;
  perRecord: ReadonlyMap<string, RecordBenchmark>;
}

export type BenchmarkCompare =
  | { kind: 'ok'; result: BenchmarkResult }
  | { kind: 'incomplete' };

export function compareWithBenchmark(
  records: readonly CompareRecord[],
  currency: Currency,
  table: RateTable,
): BenchmarkCompare {
  const base = CURRENCIES[currency].rateBase;
  const perRecord = new Map<string, RecordBenchmark>();
  let paid = 0;
  let benchCost = 0;
  let foreign = 0;

  for (const r of records) {
    if (!(r.foreign > 0)) continue;
    const found = rateOn(table, r.date);
    if (found.kind !== 'found') return { kind: 'incomplete' };
    const cost = (r.foreign * found.rate) / base;
    perRecord.set(r.id, { benchDate: found.date, benchRate: found.rate, diffPct: ((r.krw - cost) * 100) / cost });
    paid += r.krw;
    benchCost += cost;
    foreign += r.foreign;
  }
  if (!(benchCost > 0)) return { kind: 'incomplete' };

  return {
    kind: 'ok',
    result: {
      benchRate: (benchCost * base) / foreign,
      extraKrw: paid - benchCost,
      diffPct: ((paid - benchCost) * 100) / benchCost,
      perRecord,
    },
  };
}

/** 차이(%)를 한 줄 문구로. |차이| < 0.05%는 같다고 본다 */
export function describeDiff(diffPct: number): { tone: 'worse' | 'better' | 'even'; pct: string } {
  const abs = Math.abs(diffPct);
  const pct = `${(Math.round(abs * 10) / 10).toFixed(1)}%`;
  if (abs < 0.05) return { tone: 'even', pct };
  return { tone: diffPct > 0 ? 'worse' : 'better', pct };
}
