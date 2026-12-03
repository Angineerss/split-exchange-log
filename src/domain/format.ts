/**
 * 화면 표시 형식. 계산(calc.ts)과 표시를 나눠 두면 계산 테스트가 표시 형식에 흔들리지 않는다.
 * - 금액: Intl.NumberFormat('ko-KR') 천 단위 구분
 * - 환율: 소수 둘째 자리 + 단위 (원/100엔, 원/유로)
 */
import { CURRENCIES } from './currency';
import type { Currency } from './types';

const LOCALE = 'ko-KR';
const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const twoDecimalFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const percentFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });

/** 숫자와 단위를 따로 돌려줘 화면에서 단위만 작게 표시할 수 있게 한다. */
export interface Formatted {
  value: string;
  unit: string;
}

const join = (f: Formatted): string => `${f.value}${f.unit}`;

export function krwParts(amount: number): Formatted {
  return { value: integerFormat.format(amount), unit: '원' };
}

export function formatKrw(amount: number): string {
  return join(krwParts(amount));
}

export function foreignParts(amount: number, currency: Currency): Formatted {
  const info = CURRENCIES[currency];
  const fmt = info.decimals === 0 ? integerFormat : twoDecimalFormat;
  return { value: fmt.format(amount), unit: info.amountUnit };
}

export function formatForeign(amount: number, currency: Currency): string {
  return join(foreignParts(amount, currency));
}

export function rateParts(rate: number, currency: Currency): Formatted {
  return { value: twoDecimalFormat.format(rate), unit: CURRENCIES[currency].rateUnit };
}

export function formatRate(rate: number, currency: Currency): string {
  return join(rateParts(rate, currency));
}

/**
 * 달성률. 소수 첫째 자리까지 "내림"으로 표시한다.
 * 반올림하면 99.96%가 "100%"로 보여 목표를 다 모은 것처럼 착각할 수 있기 때문.
 */
export function formatPercent(pct: number): string {
  const floored = Math.floor(pct * 10 + 1e-9) / 10;
  return `${percentFormat.format(floored)}%`;
}
