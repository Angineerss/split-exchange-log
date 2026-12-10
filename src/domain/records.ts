/** 기록 생성·수정·정렬 도우미 */
import { foreignParts, krwParts } from './format';
import type { Currency, ExchangeRecord } from './types';
import { parseAmountText } from './validate';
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
    ...(value.rate !== undefined ? { rate: value.rate } : {}),
    method: value.method,
    createdAt: (options.now ?? new Date()).toISOString(),
  };
}

/**
 * F-07 수정: 검증을 통과한 값으로 바꾼 새 기록. id와 생성 시각은 그대로 둔다
 * (같은 날짜 안에서 처음 입력한 순서가 유지되도록).
 */
export function updateRecord(record: ExchangeRecord, value: RecordValue): ExchangeRecord {
  // 환율로 입력했으면 그 환율을 저장. 외화로 입력했으면, 원화·외화가 그대로일 때만 예전 환율(rate)을 유지한다
  const { rate, ...rest } = record;
  const keepRate = rate !== undefined && value.krw === record.krw && value.foreign === record.foreign;
  const nextRate = value.rate ?? (keepRate ? rate : undefined);
  return {
    ...rest,
    ...(nextRate !== undefined ? { rate: nextRate } : {}),
    date: value.date,
    krw: value.krw,
    foreign: value.foreign,
    method: value.method,
  };
}

/**
 * F-07 수정: 저장된 기록을 입력 폼 값(문자열)으로 되돌린다. 원화·받은 외화를 천 단위 쉼표가 들어간 문자열로 채우며,
 * validateRecordInput이 쉼표를 허용하므로 그대로 다시 저장하면 원래 값과 같다.
 */
export function toFormInput(record: ExchangeRecord, currency: Currency): RecordFormInput {
  return {
    date: record.date,
    krw: krwParts(record.krw).value,
    foreign: foreignParts(record.foreign, currency).value,
    method: record.method,
  };
}

/**
 * 낸 원화 칸은 만 원 단위로 입력한다 (50 → 500,000원, 46.39 → 463,900원).
 * 원 → 만 원 칸 문자열: 소수 넷째 자리(1원)까지, 천 단위 쉼표. 500000 → "50", 463900 → "46.39"
 */
export function wonToManText(won: number): string {
  return new Intl.NumberFormat('ko-KR', { maximumFractionDigits: 4 }).format(won / 10_000);
}

/**
 * 만 원 칸 문자열 → 검증(validateRecordInput)에 넘길 원 단위 문자열. "50" → "500000".
 * 비었으면 "", 숫자가 아니면 그대로 돌려줘 검증이 같은 안내를 하게 한다.
 * 소수 다섯째 자리 이하(1원 미만)가 있으면 소수가 남아 "1원 단위" 안내가 나온다.
 */
export function manToWonText(raw: string): string {
  const parsed = parseAmountText(raw);
  if (parsed.kind !== 'number') return raw;
  return String(Math.round(parsed.value * 10_000 * 1e6) / 1e6);
}

/** 환율 칸에 채울 문자열: 소수 둘째 자리, 천 단위 쉼표 */
export function rateText(rate: number): string {
  return new Intl.NumberFormat('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(rate);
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
