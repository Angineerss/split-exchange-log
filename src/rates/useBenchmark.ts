/**
 * 기록 날짜들의 기준환율(매매기준율)을 /api/rates에서 받아 와 비교 결과를 만든다.
 *
 * - 요청에는 날짜만 담는다. 금액 등 환전 기록은 보내지 않는다 (NFR-01).
 * - 지난 날짜의 고시 환율은 바뀌지 않으므로 localStorage에 저장해 두고 다시 묻지 않는다.
 *   (환전 기록과는 다른 키에 두며, 백업 파일에도 넣지 않는다. 지워져도 다시 받으면 된다.)
 * - 오늘 값(오전 11시 전에는 비어 있음)과 개발 서버의 가상 환율은 저장하지 않는다.
 * - 같은 표를 기록 폼의 "그날 기준환율 [넣기]" 참고 줄(useReferenceRate)도 쓴다.
 */
import { useEffect, useMemo, useState } from 'react';
import { compareWithBenchmark, datesToFetch, rateOn } from '../domain/benchmark';
import type { BenchmarkResult, RateTable } from '../domain/benchmark';
import { todayString } from '../domain/records';
import type { Currency, ExchangeRecord } from '../domain/types';

const CACHE_KEY = 'hwanmoa.benchmark.v1';
const CONCURRENCY = 4;

type Cache = Partial<Record<Currency, Record<string, number | null>>>;

function readCache(): Cache {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? (parsed as Cache) : {};
  } catch {
    return {};
  }
}

function writeCache(cache: Cache): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // 저장이 안 돼도 이번 화면에서는 받아 온 값을 쓴다
  }
}

interface DayRates {
  date: string;
  JPY: number | null;
  EUR: number | null;
  mock?: boolean;
}

async function fetchDay(date: string, signal: AbortSignal): Promise<DayRates> {
  const res = await fetch(`/api/rates?date=${date}`, { signal });
  if (!res.ok) throw new Error(`rates ${res.status}`);
  return (await res.json()) as DayRates;
}

interface Loaded {
  key: string;
  table: RateTable;
  failed: boolean;
  mock: boolean;
}

type TableView = { status: 'loading' } | { status: 'done'; table: RateTable; failed: boolean; mock: boolean };

/** dates의 기준환율 표. 저장해 둔 값은 다시 묻지 않는다. dates가 비면 null */
function useRateTable(dates: readonly string[], currency: Currency | null, today: string): TableView | null {
  const key = currency === null ? '' : `${currency}:${dates.join(',')}`;
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (currency === null || dates.length === 0) return;
    const controller = new AbortController();
    const cache = readCache();
    const known = cache[currency] ?? {};
    const table: Record<string, number | null> = {};
    const missing: string[] = [];
    for (const d of dates) {
      if (d in known) table[d] = known[d];
      else missing.push(d);
    }
    // 모두 저장돼 있으면 missing이 비어 아래 Promise.all([])이 바로 끝난다
    let failed = false;
    let mock = false;
    let next = 0;
    async function worker() {
      while (next < missing.length && !controller.signal.aborted) {
        const date = missing[next++];
        try {
          const day = await fetchDay(date, controller.signal);
          table[date] = day[currency as Currency];
          if (day.mock) mock = true;
        } catch {
          failed = true;
        }
      }
    }
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, missing.length) }, worker)).then(() => {
      if (controller.signal.aborted) return;
      if (!mock) {
        const fresh = readCache();
        const saved = { ...(fresh[currency] ?? {}) };
        for (const d of missing) if (d < today && d in table) saved[d] = table[d];
        writeCache({ ...fresh, [currency]: saved });
      }
      setLoaded({ key, table: { ...table }, failed, mock });
    });
    return () => controller.abort();
  }, [key, currency, dates, today]);

  if (currency === null || dates.length === 0) return null;
  if (loaded === null || loaded.key !== key) return { status: 'loading' };
  return { status: 'done', table: loaded.table, failed: loaded.failed, mock: loaded.mock };
}

export type BenchmarkView =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ok'; result: BenchmarkResult; mock: boolean };

/** 기록이 없거나 목표가 없으면 null */
export function useBenchmark(
  records: readonly ExchangeRecord[],
  currency: Currency | null,
): BenchmarkView | null {
  const today = todayString();
  const dates = useMemo(() => datesToFetch(records, today), [records, today]);
  const view = useRateTable(dates, currency, today);
  if (view === null || currency === null) return null;
  if (view.status === 'loading') return { status: 'loading' };
  const compared = compareWithBenchmark(records, currency, view.table);
  if (compared.kind === 'ok') return { status: 'ok', result: compared.result, mock: view.mock };
  // 받아 오기 실패, 또는 열흘 넘게 고시가 없는 기록이 있음
  return { status: 'error' };
}

/** 기록 폼의 참고 줄: date의 기준환율(고시가 없으면 이전 영업일 값과 그 날짜) */
export interface ReferenceRate {
  /** 고시일. 입력한 날짜가 주말·공휴일·오전 11시 전이면 이전 영업일 */
  date: string;
  rate: number;
  mock: boolean;
}

/** 날짜가 비었거나 미래이거나, 받아 오는 중이거나 실패하면 null (참고 줄을 숨긴다) */
export function useReferenceRate(date: string, currency: Currency): ReferenceRate | null {
  const today = todayString();
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date <= today;
  const dates = useMemo(() => (valid ? datesToFetch([{ date }], today) : []), [valid, date, today]);
  const view = useRateTable(dates, currency, today);
  if (view === null || view.status !== 'done') return null;
  const found = rateOn(view.table, date);
  return found.kind === 'found' ? { date: found.date, rate: found.rate, mock: view.mock } : null;
}
