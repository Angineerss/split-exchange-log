import type { Currency } from './types';

/** 통화별 규칙을 한곳에 모은다. 통화가 늘어나도 이 표만 고치면 되도록. */
export interface CurrencyInfo {
  code: Currency;
  /** 화면에 보이는 통화 이름 */
  name: string;
  /** 금액 뒤에 붙는 단위 (F-12) */
  amountUnit: string;
  /** 환율 표시 기준: JPY는 100엔당, EUR는 1유로당 (NFR-02) */
  rateBase: number;
  /** 환율 단위 표기 */
  rateUnit: string;
  /** 외화 금액의 소수 자릿수 */
  decimals: number;
  /**
   * F-13 상식 범위 (원/기준 단위). 이 범위를 벗어나면 "금액을 다시 확인해 주세요" 경고.
   * 실습용 가정: 최근 몇 년의 고시 환율보다 넉넉하게 잡은 값이며, 오입력(자릿수 실수·칸 바꿔 넣기)만 잡는 것이 목적.
   */
  plausibleRate: { min: number; max: number };
}

export const CURRENCIES: Record<Currency, CurrencyInfo> = {
  JPY: {
    code: 'JPY',
    name: '일본 엔',
    amountUnit: '엔',
    rateBase: 100,
    rateUnit: '원/100엔',
    decimals: 0,
    plausibleRate: { min: 500, max: 2000 },
  },
  EUR: {
    code: 'EUR',
    name: '유로',
    amountUnit: '유로',
    rateBase: 1,
    rateUnit: '원/유로',
    decimals: 2,
    plausibleRate: { min: 800, max: 3000 },
  },
};

export const CURRENCY_CODES: readonly Currency[] = ['JPY', 'EUR'];

export function isCurrency(value: unknown): value is Currency {
  return value === 'JPY' || value === 'EUR';
}

/**
 * 외화 금액을 최소 단위 정수로 바꾼다 (JPY: 엔, EUR: 센트).
 * EUR 합계에서 0.1 + 0.2 = 0.30000000000000004 같은 부동소수 오차를 피하려고 정수로 더한다.
 */
export function toMinor(amount: number, currency: Currency): number {
  return Math.round(amount * 10 ** CURRENCIES[currency].decimals);
}

export function fromMinor(minor: number, currency: Currency): number {
  return minor / 10 ** CURRENCIES[currency].decimals;
}
