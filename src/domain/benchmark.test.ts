import { describe, expect, it } from 'vitest';
import {
  addDays,
  compareWithBenchmark,
  datesToFetch,
  describeDiff,
  isWeekend,
  rateOn,
  weekdaysBetween,
} from './benchmark';

describe('날짜 도우미', () => {
  it('주말을 가려낸다 (2026-11-07 토, 11-08 일, 11-09 월)', () => {
    expect(isWeekend('2026-11-07')).toBe(true);
    expect(isWeekend('2026-11-08')).toBe(true);
    expect(isWeekend('2026-11-09')).toBe(false);
  });

  it('평일만 나열한다', () => {
    expect(weekdaysBetween('2026-11-06', '2026-11-10')).toEqual(['2026-11-06', '2026-11-09', '2026-11-10']);
  });

  it('달을 넘겨 날짜를 더하고 뺀다', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
});

describe('datesToFetch', () => {
  it('기록 없으면 빈 목록', () => {
    expect(datesToFetch([], '2026-12-09')).toEqual([]);
  });

  it('기록일과 그 앞 10일의 평일만, 기록 사이 기간과 오늘 이후는 뺀다', () => {
    const dates = datesToFetch([{ date: '2026-11-02' }, { date: '2026-11-16' }, { date: '2026-12-31' }], '2026-12-09');
    expect(dates[0]).toBe('2026-10-23'); // 11-02에서 10일 전(금)
    expect(dates[dates.length - 1]).toBe('2026-11-16');
    expect(dates).toContain('2026-11-06'); // 11-16의 10일 전
    expect(dates).not.toContain('2026-11-03'); // 11-02 다음날, 11-16의 10일 전보다 앞
    expect(dates.some(isWeekend)).toBe(false);
  });
});

describe('rateOn', () => {
  it('그날 값이 있으면 그 값', () => {
    expect(rateOn({ '2026-11-02': 900 }, '2026-11-02')).toEqual({ kind: 'found', date: '2026-11-02', rate: 900 });
  });

  it('주말·공휴일이면 이전 영업일 값', () => {
    const table = { '2026-11-06': 905, '2026-11-09': null };
    // 11-09(월)이 공휴일 → 주말 건너뛰고 11-06(금)
    expect(rateOn(table, '2026-11-09')).toEqual({ kind: 'found', date: '2026-11-06', rate: 905 });
    expect(rateOn(table, '2026-11-08')).toEqual({ kind: 'found', date: '2026-11-06', rate: 905 });
  });

  it('표에 아직 없으면 unknown', () => {
    expect(rateOn({}, '2026-11-02')).toEqual({ kind: 'unknown' });
  });
});

describe('compareWithBenchmark (FR-02 예시: 450,000원/50,000엔, 470,000원/50,000엔)', () => {
  const records = [
    { id: 'a', date: '2026-11-02', krw: 450_000, foreign: 50_000 },
    { id: 'b', date: '2026-11-16', krw: 470_000, foreign: 50_000 },
  ];
  const table: Record<string, number | null> = {};
  for (const d of weekdaysBetween('2026-10-20', '2026-11-16')) table[d] = 895;
  table['2026-11-02'] = 890;
  table['2026-11-16'] = 930;

  it('기준 비용으로 더 낸 원화·비율·가중 기준환율을 계산한다', () => {
    const out = compareWithBenchmark(records, 'JPY', table);
    expect(out.kind).toBe('ok');
    if (out.kind !== 'ok') return;
    // 기준 비용 = 50,000×890/100 + 50,000×930/100 = 445,000 + 465,000 = 910,000
    expect(out.result.extraKrw).toBeCloseTo(10_000, 6);
    expect(out.result.diffPct).toBeCloseTo((10_000 * 100) / 910_000, 9);
    expect(out.result.benchRate).toBeCloseTo(910, 9);
    expect(out.result.perRecord.get('a')?.diffPct).toBeCloseTo((5_000 * 100) / 445_000, 9);
  });

  it('기준환율을 아직 모르는 기록이 있으면 incomplete', () => {
    expect(compareWithBenchmark(records, 'JPY', { '2026-11-02': 890 }).kind).toBe('incomplete');
  });

  it('유로는 기준 단위 1', () => {
    const out = compareWithBenchmark([{ id: 'e', date: '2026-11-02', krw: 147_000, foreign: 100 }], 'EUR', {
      '2026-11-02': 1_470,
    });
    expect(out.kind === 'ok' && out.result.extraKrw).toBeCloseTo(0, 9);
  });
});

describe('describeDiff', () => {
  it('부호와 소수 첫째 자리', () => {
    expect(describeDiff(1.099)).toEqual({ tone: 'worse', pct: '1.1%' });
    expect(describeDiff(-0.32)).toEqual({ tone: 'better', pct: '0.3%' });
    expect(describeDiff(0.04)).toEqual({ tone: 'even', pct: '0.0%' });
  });
});
