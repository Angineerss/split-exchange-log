/**
 * F-08 백업·복원 (1순위)의 변환 함수. 화면(BackupBar)은 아직 자리만 잡아 두었다.
 * - JSON 내보내기: 저장 형식 그대로 + 내보낸 시각. 불러오기의 원본이 된다.
 * - CSV 내보내기: 엑셀에서 보기 위한 사본. 불러오기는 지원하지 않는다(형식 검사가 어려움).
 * - JSON 불러오기: localStorage와 같은 형식 검사(parseAppData)를 거친다.
 *   덮어쓰기 확인 창은 화면에서 띄운다.
 */
import { recordRate } from '../domain/calc';
import { CURRENCIES } from '../domain/currency';
import { sortByDate } from '../domain/records';
import { METHOD_LABELS, UNCLASSIFIED_LABEL } from '../domain/types';
import type { AppData } from '../domain/types';
import { parseAppData } from './schema';
import type { ParseResult } from './schema';

export const BACKUP_APP_ID = 'split-exchange-log';

export function toBackupJson(data: AppData, now: Date = new Date()): string {
  const file = {
    app: BACKUP_APP_ID,
    exportedAt: now.toISOString(),
    version: data.version,
    goal: data.goal,
    records: data.records,
  };
  return JSON.stringify(file, null, 2);
}

export function parseBackupJson(text: string): ParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'JSON 파일이 아니거나 내용이 손상되었습니다.' };
  }
  if (typeof parsed === 'object' && parsed !== null && 'app' in parsed && parsed.app !== BACKUP_APP_ID) {
    return { ok: false, error: '이 서비스에서 내보낸 백업 파일이 아닙니다.' };
  }
  return parseAppData(parsed);
}

const CSV_HEADER = ['날짜', '낸 원화(원)', '받은 외화', '통화', '건별 환율', '환율 단위', '환전 수단'];

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** 엑셀에서 한글이 깨지지 않도록 UTF-8 BOM을 붙이고, 줄바꿈은 CRLF로 한다. */
export function toCsv(data: AppData): string {
  const rows: string[][] = [CSV_HEADER];
  const goal = data.goal;
  if (goal !== null) {
    const info = CURRENCIES[goal.currency];
    for (const r of sortByDate(data.records)) {
      const rate = recordRate(r, goal.currency);
      rows.push([
        r.date,
        String(r.krw),
        r.foreign.toFixed(info.decimals),
        info.code,
        rate === null ? '' : rate.toFixed(2),
        info.rateUnit,
        r.method === null ? UNCLASSIFIED_LABEL : METHOD_LABELS[r.method],
      ]);
    }
  }
  return '﻿' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** 예: split-exchange-log_2026-12-03.json */
export function backupFileName(ext: 'json' | 'csv', now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${BACKUP_APP_ID}_${y}-${m}-${d}.${ext}`;
}
