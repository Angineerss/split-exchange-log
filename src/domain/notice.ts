/**
 * 은행·카드 앱의 환전 완료 알림(문자·푸시)을 붙여 넣으면 기록 입력 칸을 채운다. 모두 순수 함수.
 *
 * - 붙여 넣은 글은 이 기기에서만 읽고 어디에도 보내지 않는다 (NFR-01).
 * - 앱마다 알림 모양이 달라서 "단위가 붙은 숫자"를 기준으로 읽는다.
 *     "원"이 붙은 금액 → 낸 원화,  "엔/유로"가 붙은 금액 → 받은 외화,
 *     "환율 …" 또는 "…원/100엔" → 환전한 환율,  날짜(2026.12.02 · 12/02 · 12월 2일) → 날짜,
 *     카드·트래블 → 카드 / 현찰·현금 → 현금 / 계좌·통장 → 계좌
 * - "잔액·한도·누적" 바로 뒤의 금액은 이번 환전 금액이 아니므로 지우고 읽는다.
 * - 푸시 알림은 한 줄로 오는 경우가 많아 줄바꿈뿐 아니라 " / ", " | ", " · "로도 나눠 읽는다.
 * - 읽은 값은 바로 저장하지 않는다. 폼에 채워 사용자가 확인한 뒤 저장한다.
 */
import { CURRENCIES } from './currency';
import type { Currency, ExchangeMethod } from './types';
import { foreignFromRate, isValidDateString } from './validate';

export interface NoticeParse {
  date?: string;
  krw?: number;
  /** 환전한 환율 (JPY는 원/100엔, EUR는 원/유로) */
  rate?: number;
  /** 받은 외화 */
  foreign?: number;
  method?: ExchangeMethod;
  /** 목표 통화가 아닌 외화(엔 목표인데 유로 등)만 보임 */
  otherCurrency: boolean;
}

const NUM = String.raw`\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?`;

/** 이번 환전 금액이 아닌 것: "잔액 80,000엔", "한도: 1,000,000원" → 그 금액만 지운다 */
const BALANCE = new RegExp(
  String.raw`(?:잔액|잔고|한도|누적|보유|총\s*충전)[^\d\n]{0,8}(?:${NUM})\s*(?:원|엔|円|유로|JPY|EUR|KRW)?`,
  'gi',
);

const KRW_HINT = /결제|출금|승인|지불|원화|사용|금액|이체|차감/;
const FOREIGN_HINT = /충전|환전|매입|구매|입금|수령|받/;

const UNIT: Record<Currency, { after: string; before: string }> = {
  JPY: { after: '엔|円|JPY', before: 'JPY|¥|￥' },
  EUR: { after: '유로|EUR|€', before: 'EUR|€' },
};

function toNumber(text: string): number {
  return Number(text.replace(/,/g, ''));
}

/** "원/100엔", "100엔당", "1EUR당" 같은 환율 단위는 금액으로 읽히지 않게 지운다 */
function stripRateUnits(line: string): string {
  return line
    .replace(/원\s*\/\s*(?:100\s*)?(?:엔|円|JPY|유로|EUR|€)/gi, '원환율')
    .replace(/(?:100|1)\s*(?:엔|円|JPY|유로|EUR|€)\s*당/gi, '');
}

function amountsIn(line: string, after: string, before: string): number[] {
  const out: number[] = [];
  // "11/02 엔화"처럼 날짜 뒤에 통화 이름(엔화·유로화)이 오면 금액이 아니다: 단위 뒤 "화", 숫자 앞 "/" 는 제외
  const re = new RegExp(
    `(?:(?<![\\d,./])(${NUM})\\s*(?:${after})(?![a-z화]))|(?:(?:${before})\\s*(${NUM}))`,
    'gi',
  );
  for (const m of line.matchAll(re)) out.push(toNumber(m[1] ?? m[2]));
  return out.filter((n) => n > 0);
}

/** 금액 후보: 힌트 단어가 있는 조각을 먼저 (잔액 금액은 이미 지워져 있다) */
function pickAmount(lines: string[], after: string, before: string, hint: RegExp): number | undefined {
  for (const l of lines) {
    if (!hint.test(l)) continue;
    const found = amountsIn(l, after, before);
    if (found.length > 0) return found[0];
  }
  for (const l of lines) {
    const found = amountsIn(l, after, before);
    if (found.length > 0) return found[0];
  }
  return undefined;
}

function pickRate(text: string, currency: Currency): number | undefined {
  const unit = currency === 'JPY' ? '(?:100\\s*)?(?:엔|円|JPY)' : '(?:유로|EUR|€)';
  const patterns = [
    new RegExp(`(${NUM})\\s*원?\\s*\\/\\s*${unit}`, 'i'),
    new RegExp(`(?:적용\\s*)?(?:환율|매매기준율|기준율|rate)\\s*[:：=]?\\s*(${NUM})`, 'i'),
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (!m) continue;
    let rate = toNumber(m[1]);
    // 엔화 환율을 1엔당(9.196원)으로 적은 알림 → 100엔당으로
    if (currency === 'JPY' && rate > 0 && rate < 50) rate = Math.round(rate * 100 * 100) / 100;
    if (rate > 0) return rate;
  }
  return undefined;
}

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 연도가 없으면 올해, 그 날짜가 오늘 이후면 작년으로 본다 (12/30 알림을 1월에 붙여 넣는 경우) */
function pickDate(text: string, today: string): string | undefined {
  // 금액(숫자+단위)을 지워 "12.50유로"가 12월 50일로 읽히지 않게
  const clean = text.replace(new RegExp(`(?<![\\d,./])(${NUM})\\s*(?:원|엔|円|유로|JPY|EUR|KRW)(?!화)`, 'gi'), ' ');
  const full = clean.match(/(\d{4})\s*[.\-/년]\s*(\d{1,2})\s*[.\-/월]\s*(\d{1,2})/);
  if (full) {
    const d = `${full[1]}-${pad(Number(full[2]))}-${pad(Number(full[3]))}`;
    return isValidDateString(d) && d <= today ? d : undefined;
  }
  const short =
    clean.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/) ??
    clean.match(/(?<![\d.,/])(\d{1,2})\/(\d{1,2})(?![\d/])/) ??
    clean.match(/(?<![\d.,])(\d{2})\.(\d{2})(?=\s|$|\()/m);
  if (!short) return undefined;
  const md = `${pad(Number(short[1]))}-${pad(Number(short[2]))}`;
  const year = Number(today.slice(0, 4));
  for (const y of [year, year - 1]) {
    const d = `${y}-${md}`;
    if (isValidDateString(d) && d <= today) return d;
  }
  return undefined;
}

function pickMethod(text: string): ExchangeMethod | undefined {
  if (/카드|체크|트래블|월렛|wallet|페이/i.test(text)) return 'travel_card';
  if (/현찰|현금|지폐|외화\s*수령|공항|지점\s*수령/.test(text)) return 'bank_cash';
  if (/계좌|통장|예금|송금/.test(text)) return 'account';
  return undefined;
}

export function parseNotice(raw: string, currency: Currency, today: string): NoticeParse {
  const text = raw.normalize('NFKC');
  const lines = text
    .split(/\r?\n|\s[/|·]\s/)
    .map((l) => stripRateUnits(l.replace(BALANCE, ' ').trim()))
    .filter(Boolean);
  const unit = UNIT[currency];
  const other = UNIT[currency === 'JPY' ? 'EUR' : 'JPY'];

  // "적용환율 919.60원"의 919.60이 낸 원화로 읽히지 않게 환율 숫자를 지운 줄에서 찾는다
  const rateFree = lines.map((l) =>
    l.replace(new RegExp(String.raw`(?:환율|기준율|rate)\s*[:：=]?\s*(?:${NUM})\s*원?`, 'gi'), ' '),
  );
  const krw = pickAmount(rateFree, '원(?!환율)|KRW', 'KRW|₩|￦', KRW_HINT);
  const foreign = pickAmount(lines, unit.after, unit.before, FOREIGN_HINT);
  const rate = pickRate(text, currency);
  const otherFound = pickAmount(lines, other.after, other.before, FOREIGN_HINT) !== undefined;

  return {
    date: pickDate(text, today),
    krw,
    rate,
    foreign,
    method: pickMethod(text),
    otherCurrency: foreign === undefined && rate === undefined && otherFound,
  };
}

export interface NoticeFill {
  date?: string;
  krw?: number;
  rate?: number;
  /** 받은 외화: 알림에 적힌 값, 없으면 원화 + 환율로 계산한 값 */
  foreign?: number;
  method?: ExchangeMethod;
}

/**
 * 읽은 값을 폼 칸(낸 원화 + 받은 외화)에 맞춘다. 원화·환율·외화 셋 중 둘이 있으면 나머지를 계산한다.
 *   원화 + 외화 → 환율 = 원화 ÷ 외화 × 기준 단위 (소수 둘째 자리)
 *   환율 + 외화 → 원화 = 외화 × 환율 ÷ 기준 단위 (원 단위 반올림)
 */
export function noticeToFill(p: NoticeParse, currency: Currency): NoticeFill {
  const base = CURRENCIES[currency].rateBase;
  let { krw, rate } = p;
  if (krw !== undefined && rate === undefined && p.foreign !== undefined) {
    rate = Math.round(((krw * base) / p.foreign) * 100) / 100;
  }
  if (krw === undefined && rate !== undefined && p.foreign !== undefined) {
    krw = Math.round((p.foreign * rate) / base);
  }
  const fill: NoticeFill = {};
  if (p.date !== undefined) fill.date = p.date;
  if (krw !== undefined && Number.isInteger(krw)) fill.krw = krw;
  if (rate !== undefined) fill.rate = Math.round(rate * 100) / 100;
  if (p.foreign !== undefined) fill.foreign = p.foreign;
  else if (fill.krw !== undefined && fill.rate !== undefined) fill.foreign = foreignFromRate(fill.krw, fill.rate, currency);
  if (p.method !== undefined) fill.method = p.method;
  return fill;
}
