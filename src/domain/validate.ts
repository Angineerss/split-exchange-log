/**
 * 입력 검증 (F-01, F-02 / FR-01 예외).
 * 빈칸·0 이하·숫자 아님은 저장하지 않고, 어느 칸이 잘못됐는지 칸별 메시지로 돌려준다.
 */
import { recordRate } from './calc';
import { CURRENCIES, isCurrency } from './currency';
import type { Currency, ExchangeMethod, Goal } from './types';

export type FieldErrors<F extends string> = Partial<Record<F, string>>;

export type Validation<T, F extends string> =
  | { ok: true; value: T }
  | { ok: false; errors: FieldErrors<F> };

/** 금액 상한(100억). 0을 몇 개 더 누르는 실수와 정수 정밀도 문제를 막기 위한 실습용 가정. */
export const MAX_AMOUNT = 10_000_000_000;

export const MESSAGES = {
  dateEmpty: '날짜를 입력해 주세요.',
  dateInvalid: '날짜를 YYYY-MM-DD 형식의 실제 날짜로 입력해 주세요.',
  krwEmpty: '낸 원화를 입력해 주세요.',
  foreignEmpty: '받은 외화를 입력해 주세요.',
  targetEmpty: '목표 금액을 입력해 주세요.',
  notNumber: '숫자만 입력해 주세요.',
  notPositive: '0보다 큰 금액을 입력해 주세요.',
  tooLarge: '금액이 너무 큽니다. 다시 확인해 주세요.',
  krwDecimals: '원화는 1원 단위 정수로 입력해 주세요.',
  currencyMissing: '통화를 선택해 주세요.',
  currencyLocked: '기록이 있는 동안에는 통화를 바꿀 수 없습니다.',
} as const;

const FOREIGN_DECIMALS_MESSAGE: Record<Currency, string> = {
  JPY: '엔화는 1엔 단위 정수로 입력해 주세요.',
  EUR: '유로는 소수 둘째 자리(센트)까지만 입력해 주세요.',
};

/** F-13 경고 문구 */
export const RATE_CHECK_MESSAGE = '금액을 다시 확인해 주세요';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD 형식이면서 실제로 있는 날짜인가 (2026-02-30 같은 값 거부) */
export function isValidDateString(value: string): boolean {
  const m = DATE_PATTERN.exec(value);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** 숫자 값의 소수 자릿수가 digits 이하인가 (저장된 숫자를 검사할 때 사용) */
export function hasAtMostDecimals(value: number, digits: number): boolean {
  return Number.isFinite(value) && Number(value.toFixed(digits)) === value;
}

type AmountParse =
  | { kind: 'empty' }
  | { kind: 'not_number' }
  | { kind: 'number'; value: number; decimals: number };

/** 입력 문자열을 숫자로 읽는다. 천 단위 쉼표와 공백은 허용한다. */
export function parseAmountText(raw: string): AmountParse {
  const text = raw.replace(/[\s,]/g, '');
  if (text === '') return { kind: 'empty' };
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return { kind: 'not_number' };
  const value = Number(text);
  if (!Number.isFinite(value)) return { kind: 'not_number' };
  const fraction = text.split('.')[1] ?? '';
  return { kind: 'number', value, decimals: fraction.replace(/0+$/, '').length };
}

type AmountCheck = { ok: true; value: number } | { ok: false; message: string };

function checkAmount(
  raw: string,
  emptyMessage: string,
  maxDecimals: number,
  decimalsMessage: string,
): AmountCheck {
  const parsed = parseAmountText(raw);
  if (parsed.kind === 'empty') return { ok: false, message: emptyMessage };
  if (parsed.kind === 'not_number') return { ok: false, message: MESSAGES.notNumber };
  if (parsed.value <= 0) return { ok: false, message: MESSAGES.notPositive };
  if (parsed.decimals > maxDecimals) return { ok: false, message: decimalsMessage };
  if (parsed.value > MAX_AMOUNT) return { ok: false, message: MESSAGES.tooLarge };
  return { ok: true, value: parsed.value };
}

/* ───────── 환전 기록 (F-02, FR-01) ───────── */

export type RecordField = 'date' | 'krw' | 'foreign';

/** 입력 폼의 원본 값 (문자열 그대로) */
export interface RecordFormInput {
  date: string;
  krw: string;
  foreign: string;
  method: ExchangeMethod | null;
}

/** 검증을 통과한 값 */
export interface RecordValue {
  date: string;
  krw: number;
  foreign: number;
  method: ExchangeMethod | null;
}

export function validateRecordInput(
  input: RecordFormInput,
  currency: Currency,
): Validation<RecordValue, RecordField> {
  const errors: FieldErrors<RecordField> = {};

  const date = input.date.trim();
  if (date === '') errors.date = MESSAGES.dateEmpty;
  else if (!isValidDateString(date)) errors.date = MESSAGES.dateInvalid;

  const krw = checkAmount(input.krw, MESSAGES.krwEmpty, 0, MESSAGES.krwDecimals);
  if (!krw.ok) errors.krw = krw.message;

  const foreign = checkAmount(
    input.foreign,
    MESSAGES.foreignEmpty,
    CURRENCIES[currency].decimals,
    FOREIGN_DECIMALS_MESSAGE[currency],
  );
  if (!foreign.ok) errors.foreign = foreign.message;

  if (krw.ok && foreign.ok && errors.date === undefined) {
    return { ok: true, value: { date, krw: krw.value, foreign: foreign.value, method: input.method } };
  }
  return { ok: false, errors };
}

/* ───────── 목표 (F-01) ───────── */

export type GoalField = 'currency' | 'targetAmount';

export interface GoalFormInput {
  currency: string;
  targetAmount: string;
}

/**
 * @param lockedCurrency 기록이 1건이라도 있으면 지금 통화를 넘긴다. 다른 통화로 바꾸려 하면 거부한다.
 */
export function validateGoalInput(
  input: GoalFormInput,
  lockedCurrency: Currency | null = null,
): Validation<Goal, GoalField> {
  const errors: FieldErrors<GoalField> = {};
  const currency = input.currency;

  if (!isCurrency(currency)) {
    errors.currency = MESSAGES.currencyMissing;
  } else if (lockedCurrency !== null && currency !== lockedCurrency) {
    errors.currency = MESSAGES.currencyLocked;
  }

  // 통화를 아직 못 골랐으면 소수 자릿수 규칙을 정할 수 없으므로 금액은 형식만 본다(소수 둘째 자리까지 허용).
  const decimals = isCurrency(currency) ? CURRENCIES[currency].decimals : 2;
  const decimalsMessage = isCurrency(currency)
    ? FOREIGN_DECIMALS_MESSAGE[currency]
    : FOREIGN_DECIMALS_MESSAGE.EUR;
  const target = checkAmount(input.targetAmount, MESSAGES.targetEmpty, decimals, decimalsMessage);
  if (!target.ok) errors.targetAmount = target.message;

  if (isCurrency(currency) && errors.currency === undefined && target.ok) {
    return { ok: true, value: { currency, targetAmount: target.value } };
  }
  return { ok: false, errors };
}

/* ───────── 입력 중 환율 미리 보기 (F-12, F-13) ───────── */

export interface RatePreview {
  /** 지금 입력값으로 계산한 건별 환율 */
  rate: number;
  /** F-13 상식 범위를 크게 벗어남 → "금액을 다시 확인해 주세요" */
  suspicious: boolean;
}

/**
 * 입력 중인 문자열로 건별 환율을 미리 계산한다. 두 칸 모두 0보다 큰 숫자일 때만 값을 돌려주고,
 * 아직 덜 입력했거나 잘못된 값이면 null (오류 안내는 저장할 때 validateRecordInput이 맡는다).
 */
export function previewRate(krwText: string, foreignText: string, currency: Currency): RatePreview | null {
  const krw = parseAmountText(krwText);
  const foreign = parseAmountText(foreignText);
  if (krw.kind !== 'number' || foreign.kind !== 'number') return null;
  if (krw.value <= 0 || foreign.value <= 0) return null;
  const amounts = { krw: krw.value, foreign: foreign.value };
  const rate = recordRate(amounts, currency);
  if (rate === null) return null;
  return { rate, suspicious: isRateSuspicious(amounts, currency) };
}

/* ───────── 환율 상식 범위 (F-13) ───────── */

/**
 * 건별 환율이 상식 범위를 크게 벗어나는가.
 * 저장은 막지 않고 "금액을 다시 확인해 주세요" 경고만 띄우는 데 쓴다.
 * 예) JPY 기록에서 받은 엔화 칸에 환율(920)을 넣으면 100,000원 ÷ 920 × 100 ≈ 10,870원/100엔 → 경고
 */
export function isRateSuspicious(
  amounts: { krw: number; foreign: number },
  currency: Currency,
): boolean {
  const rate = recordRate(amounts, currency);
  if (rate === null) return false;
  const { min, max } = CURRENCIES[currency].plausibleRate;
  return rate < min || rate > max;
}
