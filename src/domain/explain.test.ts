import { describe, expect, it } from 'vitest';
import { formulaExample, rateBaseSuffix } from './explain';
import { formatRate } from './format';

describe('F-09 계산식 설명', () => {
  it('기준 단위 곱셈은 JPY만 붙는다', () => {
    expect(rateBaseSuffix('JPY')).toBe(' × 100');
    expect(rateBaseSuffix('EUR')).toBe('');
  });

  it('JPY 예시: 단순평균 950원이 아니라 가중평균 916.67원/100엔', () => {
    const ex = formulaExample('JPY');
    expect(ex.records.map((r) => r.rate)).toEqual([1000, 900]);
    expect(ex.totalKrw).toBe(550_000);
    expect(ex.totalForeign).toBe(60_000);
    expect(ex.simpleAverage).toBe(950);
    expect(formatRate(ex.weightedAverage, 'JPY')).toBe('916.67원/100엔');
    expect(ex.weightedAverage).toBeLessThan(ex.simpleAverage);
  });

  it('EUR 예시: 단순평균 1,550원이 아니라 가중평균 1,516.67원/유로', () => {
    const ex = formulaExample('EUR');
    expect(ex.records.map((r) => r.rate)).toEqual([1600, 1500]);
    expect(ex.totalKrw).toBe(910_000);
    expect(ex.totalForeign).toBe(600);
    expect(ex.simpleAverage).toBe(1550);
    expect(formatRate(ex.weightedAverage, 'EUR')).toBe('1,516.67원/유로');
  });
});
