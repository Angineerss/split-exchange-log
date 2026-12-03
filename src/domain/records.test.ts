import { afterEach, describe, expect, it, vi } from 'vitest';
import { createId, createRecord, sortByDate, todayString } from './records';
import type { ExchangeRecord } from './types';

function rec(id: string, date: string, createdAt: string): ExchangeRecord {
  return { id, date, krw: 1, foreign: 1, method: null, createdAt };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('F-04 날짜순 정렬', () => {
  it('날짜 오름차순, 같은 날짜는 먼저 입력한 순서. 원본은 그대로', () => {
    const records = [
      rec('c', '2026-11-20', '2026-11-20T03:00:00.000Z'),
      rec('a', '2026-11-02', '2026-11-25T00:00:00.000Z'),
      rec('b', '2026-11-20', '2026-11-20T01:00:00.000Z'),
    ];
    expect(sortByDate(records).map((r) => r.id)).toEqual(['a', 'b', 'c']);
    expect(records.map((r) => r.id)).toEqual(['c', 'a', 'b']);
  });
});

describe('기록 생성', () => {
  it('검증된 값에 id와 생성 시각을 붙인다', () => {
    const now = new Date('2026-12-03T05:00:00.000Z');
    const record = createRecord(
      { date: '2026-12-03', krw: 450_000, foreign: 50_000, method: 'bank_cash' },
      { id: 'x', now },
    );
    expect(record).toEqual({
      id: 'x',
      date: '2026-12-03',
      krw: 450_000,
      foreign: 50_000,
      method: 'bank_cash',
      createdAt: '2026-12-03T05:00:00.000Z',
    });
  });

  it('crypto.randomUUID가 없는 환경(http 접속)에서도 id를 만든다', () => {
    vi.stubGlobal('crypto', {});
    const a = createId();
    const b = createId();
    expect(a).toMatch(/^[a-z0-9]+-[a-z0-9]+$/);
    expect(a).not.toBe(b);
  });

  it('오늘 날짜는 기기 시간대 기준 YYYY-MM-DD', () => {
    expect(todayString(new Date(2026, 11, 3, 0, 30))).toBe('2026-12-03');
  });
});
