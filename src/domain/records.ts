/** 기록 생성·정렬 도우미 */
import type { ExchangeRecord } from './types';
import type { RecordValue } from './validate';

/**
 * 기록 id. crypto.randomUUID는 https·localhost에서만 있으므로
 * (예: 휴대폰에서 http://192.168.x.x 로 개발 서버에 접속) 없을 때를 대비한 대체값을 둔다.
 */
export function createId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createRecord(
  value: RecordValue,
  options: { id?: string; now?: Date } = {},
): ExchangeRecord {
  return {
    id: options.id ?? createId(),
    date: value.date,
    krw: value.krw,
    foreign: value.foreign,
    method: value.method,
    createdAt: (options.now ?? new Date()).toISOString(),
  };
}

/** F-04 날짜순(오래된 것부터). 같은 날짜면 먼저 입력한 기록이 앞. 원본 배열은 바꾸지 않는다. */
export function sortByDate(records: readonly ExchangeRecord[]): ExchangeRecord[] {
  return [...records].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
}

/** 사용자 기기 시간대 기준 오늘 날짜 YYYY-MM-DD (toISOString은 UTC라 한국 오전 9시 전에 하루 밀린다) */
export function todayString(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
