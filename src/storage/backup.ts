/**
 * F-08 백업·복원의 변환 함수 (순수 함수). 화면은 components/BackupBar.tsx.
 * - JSON 내보내기: 저장 형식 그대로 + 내보낸 시각. 불러오기의 원본이 된다.
 * - CSV 내보내기: 엑셀에서 보기 위한 사본. 불러오기는 지원하지 않는다(형식 검사가 어려움).
 * - JSON 불러오기: localStorage와 같은 형식 검사(parseAppData)를 거친다.
 *   덮어쓰기 확인 창은 화면에서 띄운다.
 */
import { displayRate } from '../domain/calc';
import { CURRENCIES } from '../domain/currency';
import { sortByDate } from '../domain/records';
import { METHOD_LABELS, UNCLASSIFIED_LABEL } from '../domain/types';
import type { AppData } from '../domain/types';
import { parseAppData } from './schema';

export const BACKUP_APP_ID = 'split-exchange-log';

export const JSON_MIME = 'application/json';
export const CSV_MIME = 'text/csv;charset=utf-8';

/** 불러올 수 있는 백업 파일 크기 상한 (1MB ≈ 기록 수천 건). 엉뚱한 큰 파일을 고른 경우를 막는다. */
export const MAX_BACKUP_BYTES = 1_000_000;

export type BackupParseResult =
  | { ok: true; data: AppData; /** 파일에 적힌 내보낸 시각 (없으면 null) */ exportedAt: string | null }
  | { ok: false; error: string };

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

export function parseBackupJson(text: string): BackupParseResult {
  let parsed: unknown;
  try {
    // 메모장 등으로 열어 저장하면 맨 앞에 BOM이 붙어 JSON.parse가 실패하므로 떼고 읽는다.
    parsed = JSON.parse(text.replace(/^﻿/, ''));
  } catch {
    return { ok: false, error: 'JSON 파일이 아니거나 내용이 손상되었습니다.' };
  }
  const fields: Record<string, unknown> =
    typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {};
  if ('app' in fields && fields.app !== BACKUP_APP_ID) {
    return { ok: false, error: '이 서비스에서 내보낸 백업 파일이 아닙니다.' };
  }
  const result = parseAppData(parsed);
  if (!result.ok) return result;
  const exportedAt = typeof fields.exportedAt === 'string' ? fields.exportedAt : null;
  return { ok: true, data: result.data, exportedAt };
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
      const rate = displayRate(r, goal.currency);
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
