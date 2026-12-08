/**
 * 저장 형식 검사. localStorage에서 읽은 값과 F-08 JSON 불러오기가 같은 검사를 쓴다.
 * 형식이 맞으면 알 수 없는 필드를 버린 깨끗한 AppData를, 아니면 사람이 읽을 수 있는 이유를 돌려준다.
 */
import { CURRENCIES, isCurrency } from '../domain/currency';
import { EXCHANGE_METHODS, DATA_VERSION } from '../domain/types';
import type { AppData, Currency, ExchangeMethod, ExchangeRecord, Goal } from '../domain/types';
import { MAX_AMOUNT, hasAtMostDecimals, isValidDateString } from '../domain/validate';

export type ParseResult = { ok: true; data: AppData } | { ok: false; error: string };

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isPositiveAmount(value: unknown, decimals: number): value is number {
  return (
    typeof value === 'number' &&
    value > 0 &&
    value <= MAX_AMOUNT &&
    hasAtMostDecimals(value, decimals)
  );
}

function isMethod(value: unknown): value is ExchangeMethod {
  return typeof value === 'string' && (EXCHANGE_METHODS as readonly string[]).includes(value);
}

function parseGoal(value: unknown): Goal | null | string {
  if (value === null) return null;
  if (!isObject(value)) return '목표(goal) 형식이 올바르지 않습니다.';
  if (!isCurrency(value.currency)) return '목표 통화는 JPY 또는 EUR여야 합니다.';
  if (!isPositiveAmount(value.targetAmount, CURRENCIES[value.currency].decimals)) {
    return '목표 금액이 올바르지 않습니다.';
  }
  return { currency: value.currency, targetAmount: value.targetAmount };
}

function parseRecord(value: unknown, currency: Currency, index: number): ExchangeRecord | string {
  const where = `${index + 1}번째 기록`;
  if (!isObject(value)) return `${where}의 형식이 올바르지 않습니다.`;
  if (typeof value.id !== 'string' || value.id === '') return `${where}에 id가 없습니다.`;
  if (typeof value.date !== 'string' || !isValidDateString(value.date)) {
    return `${where}의 날짜가 올바르지 않습니다.`;
  }
  if (!isPositiveAmount(value.krw, 0)) return `${where}의 원화 금액이 올바르지 않습니다.`;
  if (!isPositiveAmount(value.foreign, CURRENCIES[currency].decimals)) {
    return `${where}의 외화 금액이 올바르지 않습니다.`;
  }
  // method가 아예 없으면 미분류(null)로 받아 준다.
  const method = value.method ?? null;
  if (method !== null && !isMethod(method)) return `${where}의 환전 수단이 올바르지 않습니다.`;
  if (typeof value.createdAt !== 'string') return `${where}에 생성 시각이 없습니다.`;
  // 입력한 환율은 [원화 + 환율] 입력으로 바뀐 뒤의 기록에만 있다. 없으면 그대로 둔다.
  if (value.rate !== undefined && !isPositiveAmount(value.rate, 2)) return `${where}의 환율이 올바르지 않습니다.`;
  return {
    id: value.id,
    date: value.date,
    krw: value.krw,
    foreign: value.foreign,
    ...(value.rate !== undefined && { rate: value.rate }),
    method,
    createdAt: value.createdAt,
  };
}

export function parseAppData(input: unknown): ParseResult {
  if (!isObject(input)) return { ok: false, error: '데이터 형식이 올바르지 않습니다.' };

  if (input.version === undefined) return { ok: false, error: '버전 정보가 없습니다.' };
  if (input.version !== DATA_VERSION) {
    // 형식이 바뀌어 version 2가 생기면 여기서 1 → 2 변환을 추가한다.
    return { ok: false, error: `지원하지 않는 데이터 버전입니다 (version: ${String(input.version)}).` };
  }

  const goal = parseGoal(input.goal ?? null);
  if (typeof goal === 'string') return { ok: false, error: goal };

  if (!Array.isArray(input.records)) return { ok: false, error: '기록 목록(records)이 없습니다.' };
  if (input.records.length > 0 && goal === null) {
    return { ok: false, error: '목표 없이 기록만 있는 데이터는 불러올 수 없습니다.' };
  }

  const records: ExchangeRecord[] = [];
  const ids = new Set<string>();
  for (const [i, raw] of input.records.entries()) {
    // goal이 null이면 위에서 records가 비어 있음을 확인했으므로 이 반복은 돌지 않는다.
    const record = parseRecord(raw, (goal as Goal).currency, i);
    if (typeof record === 'string') return { ok: false, error: record };
    if (ids.has(record.id)) return { ok: false, error: `${i + 1}번째 기록의 id가 중복됩니다.` };
    ids.add(record.id);
    records.push(record);
  }

  return { ok: true, data: { version: DATA_VERSION, goal, records } };
}
