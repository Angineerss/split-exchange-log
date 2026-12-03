/**
 * 도메인 타입 정의.
 * src/domain 폴더는 React·브라우저 API에 의존하지 않는다(테스트하기 쉽게).
 */

/** 목표 통화 (BR-01). 이번 범위에서는 통화 1개만 다룬다. */
export type Currency = 'JPY' | 'EUR';

/** 환전 수단 태그 (F-10). 고르지 않으면 null이며 화면에서는 "미분류"로 보인다. */
export type ExchangeMethod = 'bank_cash' | 'travel_card';

export const EXCHANGE_METHODS: readonly ExchangeMethod[] = ['bank_cash', 'travel_card'];

export const METHOD_LABELS: Record<ExchangeMethod, string> = {
  bank_cash: '은행 현찰',
  travel_card: '트래블카드',
};

export const UNCLASSIFIED_LABEL = '미분류';

/** 목표 (F-01) */
export interface Goal {
  currency: Currency;
  /** 목표 외화 금액. JPY는 정수, EUR는 소수 둘째 자리까지 */
  targetAmount: number;
}

/**
 * 환전 기록 1건 (F-02).
 * 건별 환율은 저장하지 않고 항상 krw·foreign에서 계산한다(수정·삭제 후에도 일관성 유지).
 */
export interface ExchangeRecord {
  id: string;
  /** 환전한 날짜 YYYY-MM-DD */
  date: string;
  /** 낸 원화 (정수, 원) */
  krw: number;
  /** 받은 외화. JPY는 정수, EUR는 소수 둘째 자리까지 */
  foreign: number;
  method: ExchangeMethod | null;
  /** 기록을 만든 시각 (ISO 8601). 같은 날짜 기록끼리의 정렬 기준 */
  createdAt: string;
}

/** 저장 형식의 버전. 형식이 바뀌면 올리고 storage/schema.ts에 변환을 추가한다. */
export const DATA_VERSION = 1;

/** localStorage 키 하나에 통째로 저장하는 앱 데이터 */
export interface AppData {
  version: typeof DATA_VERSION;
  goal: Goal | null;
  records: ExchangeRecord[];
}

export function emptyData(): AppData {
  return { version: DATA_VERSION, goal: null, records: [] };
}
