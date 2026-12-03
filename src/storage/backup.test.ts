import { describe, expect, it } from 'vitest';
import { fr02SampleData } from '../dev/sampleData';
import type { AppData } from '../domain/types';
import { backupFileName, parseBackupJson, toBackupJson, toCsv } from './backup';

describe('F-08 JSON 백업·불러오기', () => {
  it('내보낸 JSON을 그대로 불러올 수 있다', () => {
    const data = fr02SampleData(new Date('2026-12-03T00:00:00.000Z'));
    const json = toBackupJson(data, new Date('2026-12-03T09:00:00.000Z'));
    expect(JSON.parse(json)).toMatchObject({
      app: 'split-exchange-log',
      exportedAt: '2026-12-03T09:00:00.000Z',
      version: 1,
    });
    expect(parseBackupJson(json)).toEqual({
      ok: true,
      data,
      exportedAt: '2026-12-03T09:00:00.000Z',
    });
  });

  it('메모장 등이 붙인 BOM이 있어도 읽고, 내보낸 시각이 없으면 null', () => {
    const text = '﻿{"version":1,"goal":null,"records":[]}';
    expect(parseBackupJson(text)).toEqual({
      ok: true,
      data: { version: 1, goal: null, records: [] },
      exportedAt: null,
    });
  });

  it('빈 파일은 거부', () => {
    expect(parseBackupJson('')).toEqual({ ok: false, error: 'JSON 파일이 아니거나 내용이 손상되었습니다.' });
  });

  it('기록 내용이 잘못된 파일은 몇 번째 기록이 문제인지 알려 준다', () => {
    const text =
      '{"app":"split-exchange-log","version":1,"goal":{"currency":"JPY","targetAmount":100000},"records":[{"id":"a","date":"2026-11-01","krw":100000,"foreign":0,"method":null,"createdAt":""}]}';
    expect(parseBackupJson(text)).toEqual({ ok: false, error: '1번째 기록의 외화 금액이 올바르지 않습니다.' });
  });

  it('JSON이 아니면 거부', () => {
    const result = parseBackupJson('hello');
    expect(result.ok).toBe(false);
  });

  it('다른 앱의 파일이면 거부', () => {
    const result = parseBackupJson('{"app":"other","version":1,"goal":null,"records":[]}');
    expect(result).toEqual({ ok: false, error: '이 서비스에서 내보낸 백업 파일이 아닙니다.' });
  });

  it('형식 검사를 통과하지 못하면 이유를 돌려준다', () => {
    const result = parseBackupJson('{"app":"split-exchange-log","goal":null,"records":[]}');
    expect(result).toEqual({ ok: false, error: '버전 정보가 없습니다.' });
  });
});

describe('F-08 CSV 내보내기', () => {
  it('BOM + 머리글 + 날짜순 행, 건별 환율 포함', () => {
    const data: AppData = {
      version: 1,
      goal: { currency: 'EUR', targetAmount: 1000 },
      records: [
        { id: 'b', date: '2026-11-20', krw: 32_000, foreign: 20.2, method: 'travel_card', createdAt: 't' },
        { id: 'a', date: '2026-11-02', krw: 16_000, foreign: 10.1, method: null, createdAt: 't' },
      ],
    };
    const csv = toCsv(data);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv.slice(1).split('\r\n')).toEqual([
      '날짜,낸 원화(원),받은 외화,통화,건별 환율,환율 단위,환전 수단',
      '2026-11-02,16000,10.10,EUR,1584.16,원/유로,미분류',
      '2026-11-20,32000,20.20,EUR,1584.16,원/유로,트래블카드',
      '',
    ]);
  });

  it('파일 이름에 날짜를 붙인다', () => {
    expect(backupFileName('json', new Date(2026, 11, 3))).toBe('split-exchange-log_2026-12-03.json');
    expect(backupFileName('csv', new Date(2026, 11, 3))).toBe('split-exchange-log_2026-12-03.csv');
  });
});
