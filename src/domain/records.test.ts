import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createId,
  createRecord,
  sortByDate,
  toFormInput,
  todayString,
  updateRecord,
} from './records';
import type { ExchangeRecord } from './types';
import { validateRecordInput } from './validate';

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
      { date: '2026-12-03', krw: 450_000, foreign: 50_000, rate: 900, method: 'bank_cash' },
      { id: 'x', now },
    );
    expect(record).toEqual({
      id: 'x',
      date: '2026-12-03',
      krw: 450_000,
      foreign: 50_000,
      rate: 900,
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

describe('F-07 기록 수정', () => {
  const original: ExchangeRecord = {
    id: 'keep-me',
    date: '2026-11-16',
    krw: 470_000,
    foreign: 50_000,
    method: 'travel_card',
    createdAt: '2026-11-16T01:00:00.000Z',
  };

  it('값만 바꾸고 id·생성 시각은 그대로 둔다', () => {
    const updated = updateRecord(original, {
      date: '2026-11-17',
      krw: 480_000,
      foreign: 45_000,
      rate: 1_066.67,
      method: 'travel_card',
    });
    expect(updated).toEqual({
      id: 'keep-me',
      date: '2026-11-17',
      krw: 480_000,
      foreign: 45_000,
      rate: 1_066.67,
      method: 'travel_card',
      createdAt: '2026-11-16T01:00:00.000Z',
    });
    expect(original.krw).toBe(470_000); // 원본은 바뀌지 않는다
  });

  it('수정 폼에는 원화와 건별 환율을 천 단위 쉼표가 들어간 문자열로 채운다 (수단 태그는 유지)', () => {
    expect(toFormInput(original, 'JPY')).toEqual({
      date: '2026-11-16',
      krw: '470,000',
      rate: '940.00',
      method: 'travel_card',
    });
    expect(toFormInput({ ...original, krw: 1_600_000, foreign: 1_000.05 }, 'EUR').rate).toBe('1,599.92');
    // 입력한 환율이 저장돼 있으면 계산값(915.33)이 아니라 입력값을 채운다
    expect(toFormInput({ ...original, krw: 100_000, foreign: 10_925, rate: 915.37 }, 'JPY').rate).toBe('915.37');
  });

  it.each([
    ['JPY', { ...original }],
    ['EUR', { ...original, krw: 16_000, foreign: 10.1 }],
    ['EUR', { ...original, krw: 1_600_000, foreign: 1_000.05 }],
    ['JPY', { ...original, krw: 100_000, foreign: 10_925, rate: 915.37 }],
  ] as const)('폼 값을 그대로 저장하면 원화·외화가 원래 값과 같다 (%s)', (currency, record) => {
    const result = validateRecordInput(toFormInput(record, currency), currency);
    if (!result.ok) throw new Error('should pass');
    expect(result.value).toMatchObject({ date: record.date, krw: record.krw, foreign: record.foreign, method: record.method });
  });
});
