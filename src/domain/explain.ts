/**
 * F-09 "은행 앱과 왜 다른가요?" 설명에 쓰는 계산식·예시.
 * 예시 숫자도 실제 계산 함수(calc.ts)로 계산해, 설명과 앱의 계산이 어긋나지 않게 한다.
 */
import { recordRate, sumForeign, sumKrw, weightedAverageRate } from './calc';
import { CURRENCIES } from './currency';
import type { Currency } from './types';

/** 계산식 끝에 붙는 기준 단위 곱셈. JPY는 " × 100", EUR는 곱할 필요가 없어 빈 문자열 */
export function rateBaseSuffix(currency: Currency): string {
  const base = CURRENCIES[currency].rateBase;
  return base === 1 ? '' : ` × ${base}`;
}

interface ExampleRecord {
  krw: number;
  foreign: number;
}

/**
 * 단순평균과 가중평균이 다른 예시 2건 (통화별).
 * 두 번째 회차에 더 싼 환율로 더 많이 바꿔서, 가중평균이 단순평균보다 낮게 나온다.
 */
const EXAMPLE_RECORDS: Record<Currency, readonly [ExampleRecord, ExampleRecord]> = {
  // 1,000원/100엔으로 10,000엔, 900원/100엔으로 50,000엔
  JPY: [
    { krw: 100_000, foreign: 10_000 },
    { krw: 450_000, foreign: 50_000 },
  ],
  // 1,600원/유로로 100유로, 1,500원/유로로 500유로
  EUR: [
    { krw: 160_000, foreign: 100 },
    { krw: 750_000, foreign: 500 },
  ],
};

export interface FormulaExample {
  records: readonly { krw: number; foreign: number; rate: number }[];
  totalKrw: number;
  totalForeign: number;
  /** 건별 환율을 그냥 평균한 값. 설명에서 "이렇게 계산하면 틀린다"를 보여 주는 용도로만 쓴다. */
  simpleAverage: number;
  /** 앱이 실제로 쓰는 가중평균 */
  weightedAverage: number;
}

export function formulaExample(currency: Currency): FormulaExample {
  const source = EXAMPLE_RECORDS[currency];
  const records = source.map((r) => ({ ...r, rate: recordRate(r, currency) as number }));
  return {
    records,
    totalKrw: sumKrw(source),
    totalForeign: sumForeign(source, currency),
    simpleAverage: records.reduce((sum, r) => sum + r.rate, 0) / records.length,
    weightedAverage: weightedAverageRate(source, currency) as number,
  };
}
