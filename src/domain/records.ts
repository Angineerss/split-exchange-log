/** 기록 생성·수정·정렬 도우미 */
import { foreignParts, krwParts } from './format';
import type { Currency, ExchangeRecord } from './types';
import type { RecordFormInput, RecordValue } from './validate';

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

/**
 * F-07 수정: 검증을 통과한 값으로 바꾼 새 기록. id와 생성 시각은 그대로 둔다
 * (같은 날짜 안에서 처음 입력한 순서가 유지되도록).
 */
export function updateRecord(record: ExchangeRecord, value: RecordValue): ExchangeRecord {
  return {
    ...record,
    date: value.date,
    krw: value.krw,
    foreign: value.foreign,
    method: value.method,
  };
}

/**
 * F-07 수정: 저장된 기록을 입력 폼 값(문자열)으로 되돌린다.
 * 천 단위 쉼표를 넣어 읽기 쉽게 하며, validateRecordInput이 쉼표를 허용하므로 그대로 다시 저장할 수 있다.
 */
export function toFormInput(record: ExchangeRecord, currency: Currency): RecordFormInput {
  return {
    date: record.date,
    krw: krwParts(record.krw).value,
    foreign: foreignParts(record.foreign, currency).value,
    method: record.method,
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
