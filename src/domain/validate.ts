/**
 * 입력 검증 (F-01, F-02 / FR-01 예외).
 * 빈칸·0 이하·숫자 아님은 저장하지 않고, 어느 칸이 잘못됐는지 칸별 메시지로 돌려준다.
 *
 * 기록 입력은 기본이 [낸 원화 + 받은 외화]다 (FR-01, 12/10 교수님 피드백으로 "환전한 환율" 입력에서 되돌림).
 * 이번 환율은 두 값으로 계산해 미리 보여 준다(previewRate).
 * (rate를 넘기면 [낸 원화 + 환전한 환율]로도 검증한다. 지금 화면은 쓰지 않음 — 받은 외화는 환율로 계산해
 * 최소 단위(1엔·1센트)로 반올림한다(이때 입력한 환율도 함께 저장). 저장 형식은 그대로 krw·foreign(+rate)이다.
 */
import { displayRate } from './calc';
import { CURRENCIES, fromMinor, isCurrency } from './currency';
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
  rateEmpty: '환전한 환율을 입력해 주세요.',
  rateDecimals: '환율은 소수 둘째 자리까지 입력해 주세요.',
  rateTooSmall: '이 금액·환율로는 받을 외화가 0이 됩니다. 다시 확인해 주세요.',
  methodMissing: '환전 수단을 골라 주세요.',
  targetEmpty: '목표 금액을 입력해 주세요.',
  notNumber: '숫자만 입력해 주세요.',
  notPositive: '0보다 큰 금액을 입력해 주세요.',
  tooLarge: '금액이 너무 큽니다. 다시 확인해 주세요.',
  krwDecimals: '1원 단위까지만 입력할 수 있어요. 만 원 아래는 소수 넷째 자리까지 입력해 주세요.',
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

export type RecordField = 'date' | 'krw' | 'foreign' | 'rate' | 'method';

/** 입력 폼의 원본 값 (문자열 그대로) */
export interface RecordFormInput {
  date: string;
  /** 낸 원화 (원 단위 문자열. 폼은 만 원 칸을 manToWonText로 바꿔 넘긴다) */
  krw: string;
  /** 받은 외화 (JPY는 엔, EUR는 유로) */
  foreign: string;
  /** "환율로 입력하기"일 때만: 환전한 환율 (JPY는 원/100엔, EUR는 원/유로). 있으면 foreign 대신 이 값으로 계산한다 */
  rate?: string;
  method: ExchangeMethod | null;
}

/** 검증을 통과한 값 (저장 형식과 같다) */
export interface RecordValue {
  date: string;
  krw: number;
  foreign: number;
  /** 환율로 입력했을 때 그 환율 */
  rate?: number;
  method: ExchangeMethod;
}

/**
 * 낸 원화와 환율로 받은 외화를 계산한다: krw ÷ 환율 × 기준 단위, 최소 단위로 반올림.
 * 예) 450,000원, 900원/100엔 → 50,000엔 / 16,000원, 1,600원/유로 → 10.00유로
 */
export function foreignFromRate(krw: number, rate: number, currency: Currency): number {
  const { rateBase, decimals } = CURRENCIES[currency];
  return fromMinor(Math.round((krw * rateBase * 10 ** decimals) / rate), currency);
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

  let foreign: number | null = null;
  let rate: number | undefined;
  if (input.rate !== undefined) {
    const r = checkAmount(input.rate, MESSAGES.rateEmpty, 2, MESSAGES.rateDecimals);
    if (!r.ok) errors.rate = r.message;
    else if (krw.ok) {
      const f = foreignFromRate(krw.value, r.value, currency);
      if (f > 0) {
        foreign = f;
        rate = r.value;
      } else errors.rate = MESSAGES.rateTooSmall;
    }
  } else {
    const f = checkAmount(input.foreign, MESSAGES.foreignEmpty, CURRENCIES[currency].decimals, FOREIGN_DECIMALS_MESSAGE[currency]);
    if (!f.ok) errors.foreign = f.message;
    else foreign = f.value;
  }

  if (input.method === null) errors.method = MESSAGES.methodMissing;

  if (krw.ok && foreign !== null && input.method !== null && Object.values(errors).every((e) => e === undefined)) {
    const value: RecordValue = { date, krw: krw.value, foreign, method: input.method };
    if (rate !== undefined) value.rate = rate;
    return { ok: true, value };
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

/* ───────── 입력 중 받을 외화 미리 보기 (F-12, F-13) ───────── */

export interface RatePreview {
  /** 지금 입력값으로 계산한 이번 환율 (JPY는 원/100엔, EUR는 원/유로) */
  rate: number;
  /** F-13 환율이 상식 범위를 크게 벗어남 → "금액을 다시 확인해 주세요" */
  suspicious: boolean;
}

/**
 * 입력 중인 문자열(원 단위 원화, 외화)로 이번 환율을 미리 계산한다. 두 칸 모두 0보다 큰 숫자일 때만 값을 돌려주고,
 * 아직 덜 입력했거나 잘못된 값이면 null (오류 안내는 저장할 때 validateRecordInput이 맡는다).
 */
export function previewRate(krwText: string, foreignText: string, currency: Currency): RatePreview | null {
  const krw = parseAmountText(krwText);
  const foreign = parseAmountText(foreignText);
  if (krw.kind !== 'number' || foreign.kind !== 'number') return null;
  if (krw.value <= 0 || foreign.value <= 0) return null;
  const rate = (krw.value * CURRENCIES[currency].rateBase) / foreign.value;
  return { rate, suspicious: isRateOutOfRange(rate, currency) };
}

export interface ForeignPreview {
  /** 지금 입력값(원화 + 환율)으로 계산한 받을 외화 */
  foreign: number;
  suspicious: boolean;
}

/** "환율로 입력하기"일 때: 원화 + 환율로 받을 외화를 미리 계산한다 */
export function previewForeign(krwText: string, rateText: string, currency: Currency): ForeignPreview | null {
  const krw = parseAmountText(krwText);
  const rate = parseAmountText(rateText);
  if (krw.kind !== 'number' || rate.kind !== 'number') return null;
  if (krw.value <= 0 || rate.value <= 0) return null;
  const foreign = foreignFromRate(krw.value, rate.value, currency);
  if (!(foreign > 0)) return null;
  return { foreign, suspicious: isRateOutOfRange(rate.value, currency) };
}

/* ───────── 환율 상식 범위 (F-13) ───────── */

/** 환율 값이 상식 범위를 크게 벗어나는가. 예) JPY인데 100엔당이 아니라 1엔당(9.2)으로 넣은 경우 */
export function isRateOutOfRange(rate: number, currency: Currency): boolean {
  const { min, max } = CURRENCIES[currency].plausibleRate;
  return rate < min || rate > max;
}

/**
 * 저장된 기록의 건별 환율이 상식 범위를 크게 벗어나는가 (예전에 원화·외화를 직접 넣던 시절의 기록 포함).
 * 저장은 막지 않고 "금액을 다시 확인해 주세요" 경고만 띄우는 데 쓴다.
 */
export function isRateSuspicious(
  amounts: { krw: number; foreign: number; rate?: number },
  currency: Currency,
): boolean {
  const rate = displayRate(amounts, currency);
  return rate !== null && isRateOutOfRange(rate, currency);
}
