import { describe, expect, it } from 'vitest';
import { fr02SampleData } from '../dev/sampleData';
import { emptyData } from '../domain/types';
import {
  CORRUPTED_KEY,
  STORAGE_KEY,
  canPersist,
  loadData,
  saveData,
} from './localStore';
import type { StorageLike } from './localStore';

/** 테스트용 메모리 저장소 */
class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  keys(): string[] {
    return [...this.map.keys()];
  }
}

/** localStorage가 막힌 브라우저 흉내 */
const throwingStorage: StorageLike = {
  getItem() {
    throw new DOMException('denied', 'SecurityError');
  },
  setItem() {
    throw new DOMException('quota', 'QuotaExceededError');
  },
  removeItem() {
    throw new DOMException('denied', 'SecurityError');
  },
};

describe('저장 후 다시 읽기 (새로고침해도 기록 유지)', () => {
  it('키 하나에 { version: 1, goal, records }를 저장하고 그대로 읽는다', () => {
    const storage = new MemoryStorage();
    const data = fr02SampleData(new Date('2026-12-03T00:00:00.000Z'));

    expect(saveData(data, storage)).toEqual({ ok: true });
    expect(storage.keys()).toEqual([STORAGE_KEY]);
    expect(JSON.parse(storage.getItem(STORAGE_KEY) as string)).toMatchObject({ version: 1 });

    expect(loadData(storage)).toEqual({ status: 'ok', data });
  });

  it('처음 쓰는 브라우저면 empty', () => {
    expect(loadData(new MemoryStorage())).toEqual({ status: 'empty', data: emptyData() });
  });
});

describe('손상된 localStorage 값', () => {
  function loadRaw(raw: string) {
    const storage = new MemoryStorage();
    storage.setItem(STORAGE_KEY, raw);
    return { storage, result: loadData(storage) };
  }

  it('JSON이 아니면 빈 데이터로 시작하고 원본 문자열을 따로 보존한다', () => {
    const { storage, result } = loadRaw('{"version":1,"goal":');
    expect(result.status).toBe('corrupted');
    expect(result.data).toEqual(emptyData());
    expect(storage.getItem(CORRUPTED_KEY)).toBe('{"version":1,"goal":');
  });

  it.each([
    ['null', '데이터 형식'],
    ['[]', '데이터 형식'],
    ['{"goal":null,"records":[]}', '버전 정보'],
    ['{"version":2,"goal":null,"records":[]}', '지원하지 않는 데이터 버전'],
    ['{"version":1,"goal":{"currency":"USD","targetAmount":100},"records":[]}', 'JPY 또는 EUR'],
    ['{"version":1,"goal":{"currency":"JPY","targetAmount":0},"records":[]}', '목표 금액'],
    ['{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":{}}', '기록 목록'],
    [
      '{"version":1,"goal":null,"records":[{"id":"a","date":"2026-11-01","krw":1,"foreign":1,"method":null,"createdAt":""}]}',
      '목표 없이',
    ],
    [
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":100000,"foreign":0,"method":null,"createdAt":""}]}',
      '외화 금액',
    ],
    [
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":"100000","foreign":1,"method":null,"createdAt":""}]}',
      '원화 금액',
    ],
    [
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-02-30","krw":1,"foreign":1,"method":null,"createdAt":""}]}',
      '날짜',
    ],
    [
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":1,"foreign":1,"method":"cash","createdAt":""}]}',
      '환전 수단',
    ],
    [
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":1,"foreign":1,"method":null,"createdAt":""},{"id":"a","date":"2026-11-02","krw":1,"foreign":1,"method":null,"createdAt":""}]}',
      'id가 중복',
    ],
  ])('형식이 틀린 값 %s → corrupted (%s)', (raw, reasonPart) => {
    const { storage, result } = loadRaw(raw);
    expect(result.status).toBe('corrupted');
    if (result.status !== 'corrupted') return;
    expect(result.reason).toContain(reasonPart);
    expect(result.data).toEqual(emptyData());
    expect(storage.getItem(CORRUPTED_KEY)).toBe(raw);
  });

  it('F-10 분류 변경 후에도 옛 저장값(bank_cash·travel_card)과 새 값(account)을 모두 읽는다', () => {
    const { result } = loadRaw(
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100000},"records":[' +
        '{"id":"a","date":"2026-11-01","krw":1,"foreign":1,"method":"bank_cash","createdAt":""},' +
        '{"id":"b","date":"2026-11-02","krw":1,"foreign":1,"method":"travel_card","createdAt":""},' +
        '{"id":"c","date":"2026-11-03","krw":1,"foreign":1,"method":"account","createdAt":""}]}',
    );
    expect(result.status).toBe('ok');
    if (result.status !== 'ok') return;
    expect(result.data.records.map((r) => r.method)).toEqual(['bank_cash', 'travel_card', 'account']);
  });

  it('method가 빠진 옛 기록은 미분류(null)로 받아 주고, 모르는 필드는 버린다', () => {
    const { result } = loadRaw(
      '{"version":1,"extra":true,"goal":{"currency":"EUR","targetAmount":500.5},"records":[{"id":"a","date":"2026-11-01","krw":16000,"foreign":10.1,"createdAt":"t","memo":"x"}]}',
    );
    expect(result).toEqual({
      status: 'ok',
      data: {
        version: 1,
        goal: { currency: 'EUR', targetAmount: 500.5 },
        records: [{ id: 'a', date: '2026-11-01', krw: 16000, foreign: 10.1, method: null, createdAt: 't' }],
      },
    });
  });

  it('입력한 환율(rate)이 있는 기록은 그대로 읽고, 형식이 틀리면 거부한다', () => {
    const ok = loadRaw(
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":100000,"foreign":10925,"rate":915.37,"method":"travel_card","createdAt":"t"}]}',
    ).result;
    expect(ok.status === 'ok' && ok.data.records[0].rate).toBe(915.37);
    const bad = loadRaw(
      '{"version":1,"goal":{"currency":"JPY","targetAmount":100},"records":[{"id":"a","date":"2026-11-01","krw":100000,"foreign":10925,"rate":915.375,"method":"travel_card","createdAt":"t"}]}',
    ).result;
    expect(bad.status).toBe('corrupted');
  });
});

describe('localStorage를 쓸 수 없는 환경', () => {
  it('저장소가 없으면 unavailable', () => {
    expect(loadData(null).status).toBe('unavailable');
    expect(saveData(emptyData(), null)).toEqual({ ok: false, reason: 'unavailable' });
    expect(canPersist(null)).toBe(false);
  });

  it('읽기·쓰기가 예외를 던져도 앱이 죽지 않는다', () => {
    expect(loadData(throwingStorage).status).toBe('unavailable');
    expect(saveData(emptyData(), throwingStorage)).toEqual({ ok: false, reason: 'write_failed' });
    expect(canPersist(throwingStorage)).toBe(false);
  });

  it('정상 저장소는 쓰기 시험을 통과하고 시험용 키를 남기지 않는다', () => {
    const storage = new MemoryStorage();
    expect(canPersist(storage)).toBe(true);
    expect(storage.keys()).toEqual([]);
  });
});
