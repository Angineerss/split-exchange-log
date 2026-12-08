/**
 * 도메인 타입 정의.
 * src/domain 폴더는 React·브라우저 API에 의존하지 않는다(테스트하기 쉽게).
 */

/** 목표 통화 (BR-01). 이번 범위에서는 통화 1개만 다룬다. */
export type Currency = 'JPY' | 'EUR';

/**
 * 환전 수단 태그 (F-10). 고르지 않으면 null이며 화면에서는 "미분류"로 보인다.
 * 기준: "바꾼 외화를 지금 어떤 형태로 들고 있나(보유 형태)" — F-11 수단별 보유와 맞추기 위함.
 *
 * 주의: 저장값 이름과 화면 표시가 다르다. 처음에는 [은행 현찰 / 트래블카드]였다가
 * 보유 형태 기준 [카드 / 현금 / 계좌]로 바꾸면서, 이미 저장된 데이터·백업 파일과 호환되도록
 * 저장값은 그대로 두고 표시만 바꿨다.
 *   travel_card → "카드"   bank_cash → "현금"   account → "계좌"(새로 추가)
 */
export type ExchangeMethod = 'travel_card' | 'bank_cash' | 'account';

/** 화면 표시 순서. 카드를 맨 앞에 둔다(현금을 들고 가는 학생이 적을 것이라는 판단 — 실제 비중은 확인 필요). */
export const EXCHANGE_METHODS: readonly ExchangeMethod[] = ['travel_card', 'bank_cash', 'account'];

export const METHOD_LABELS: Record<ExchangeMethod, string> = {
  travel_card: '카드',
  bank_cash: '현금',
  account: '계좌',
};

/** 입력 폼 선택지 아래에 보여 주는 설명 */
export const METHOD_DESCRIPTIONS: Record<ExchangeMethod, string> = {
  travel_card: '트래블카드·트래블월렛 등 외화 충전 카드',
  bank_cash: '은행·환전소·공항에서 받은 지폐',
  account: '현지 계좌 송금, 외화통장',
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
 * 입력은 [낸 원화 + 환전한 환율]이고, 받은 외화는 환율로 계산해 최소 단위로 반올림해 저장한다.
 * 가중평균·누적은 항상 krw·foreign으로 계산한다. rate는 목록·수정 폼에 "입력한 그대로" 보여 주기 위한 값.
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
  /**
   * 입력한 환율 (JPY는 원/100엔, EUR는 원/유로, 소수 둘째 자리까지).
   * 받은 외화를 반올림하므로 krw÷foreign과 조금 다를 수 있다. 원화·외화를 직접 넣던 예전 기록에는 없다.
   */
  rate?: number;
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
