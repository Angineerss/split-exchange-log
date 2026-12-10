/**
 * 화면 표시 형식. 계산(calc.ts)과 표시를 나눠 두면 계산 테스트가 표시 형식에 흔들리지 않는다.
 * - 금액: Intl.NumberFormat('ko-KR') 천 단위 구분
 * - 환율: 소수 둘째 자리 + 단위 (원/100엔, 원/유로)
 */
import { CURRENCIES } from './currency';
import type { AppData, Currency } from './types';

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

/**
 * 원화를 만·억 단위로 읽기 쉽게: 500000 → "50만 원", 463900 → "46만 3,900원",
 * 120000000 → "1억 2,000만 원", 9000 → "9,000원". 정수가 아니거나 0 이하면 null.
 */
export function formatKrwKorean(amount: number): string | null {
  if (!Number.isInteger(amount) || amount <= 0) return null;
  const eok = Math.floor(amount / 100_000_000);
  const man = Math.floor((amount % 100_000_000) / 10_000);
  const rest = amount % 10_000;
  const parts: string[] = [];
  if (eok > 0) parts.push(`${integerFormat.format(eok)}억`);
  if (man > 0) parts.push(`${integerFormat.format(man)}만`);
  if (rest > 0) parts.push(`${integerFormat.format(rest)}원`);
  else parts[parts.length - 1] += ' 원';
  return parts.join(' ');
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

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

/** "2026-11-07" → "11월 7일", withWeekday면 "11월 7일(금)" */
export function formatMonthDay(date: string, withWeekday = false): string {
  const [, m, d] = date.split('-').map(Number);
  const md = `${m}월 ${d}일`;
  if (!withWeekday) return md;
  return `${md}(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
}

/**
 * 달성률. 소수 첫째 자리까지 "내림"으로 표시한다.
 * 반올림하면 99.96%가 "100%"로 보여 목표를 다 모은 것처럼 착각할 수 있기 때문.
 */
export function formatPercent(pct: number): string {
  const floored = Math.floor(pct * 10 + 1e-9) / 10;
  return `${percentFormat.format(floored)}%`;
}

/** 데이터 한 줄 요약 (F-08 덮어쓰기 확인 창). 예: "목표 100,000엔 · 기록 2건" */
export function describeData(data: Pick<AppData, 'goal' | 'records'>): string {
  const goalText =
    data.goal === null
      ? '목표 없음'
      : `목표 ${formatForeign(data.goal.targetAmount, data.goal.currency)}`;
  return `${goalText} · 기록 ${data.records.length}건`;
}

/** ISO 시각을 기기 시간대의 "YYYY-MM-DD HH:mm"으로. 읽을 수 없는 값이면 null */
export function formatDateTime(iso: string): string | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
