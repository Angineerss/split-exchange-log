/**
 * localStorage 저장소 (NFR-01).
 * - 키 하나(STORAGE_KEY)에 { version: 1, goal, records[] }를 JSON으로 저장한다.
 * - 모든 읽기·쓰기를 try/catch로 감싼다. 사생활 보호 모드·저장 공간 부족·브라우저 설정으로
 *   localStorage 접근 자체가 예외를 던질 수 있기 때문이다.
 * - 손상된 값을 발견하면 빈 상태로 시작하되, 원본 문자열은 CORRUPTED_KEY에 한 번 보존해
 *   다음 저장 때 덮어써져 영영 사라지는 일을 막는다.
 */
import { emptyData } from '../domain/types';
import type { AppData } from '../domain/types';
import { parseAppData } from './schema';

export const STORAGE_KEY = 'split-exchange-log';
export const CORRUPTED_KEY = 'split-exchange-log.corrupted';
const PROBE_KEY = 'split-exchange-log.probe';

/** 테스트에서 가짜 저장소를 넘길 수 있도록 필요한 메서드만 요구한다. */
export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function getBrowserStorage(): StorageLike | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export type LoadResult =
  | { status: 'ok'; data: AppData }
  /** 저장된 값이 없음(처음 사용) */
  | { status: 'empty'; data: AppData }
  /** 저장된 값이 손상됨 → 빈 데이터로 시작, 원본은 CORRUPTED_KEY에 보존 */
  | { status: 'corrupted'; data: AppData; reason: string }
  /** localStorage를 쓸 수 없음 */
  | { status: 'unavailable'; data: AppData };

export function loadData(storage: StorageLike | null = getBrowserStorage()): LoadResult {
  if (storage === null) return { status: 'unavailable', data: emptyData() };

  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { status: 'unavailable', data: emptyData() };
  }
  if (raw === null) return { status: 'empty', data: emptyData() };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    preserveCorrupted(storage, raw);
    return { status: 'corrupted', data: emptyData(), reason: 'JSON 형식이 아닙니다.' };
  }

  const result = parseAppData(parsed);
  if (!result.ok) {
    preserveCorrupted(storage, raw);
    return { status: 'corrupted', data: emptyData(), reason: result.error };
  }
  return { status: 'ok', data: result.data };
}

function preserveCorrupted(storage: StorageLike, raw: string): void {
  try {
    storage.setItem(CORRUPTED_KEY, raw);
  } catch {
    // 보존까지 실패하면 할 수 있는 일이 없다. 화면 안내는 status로 한다.
  }
}

export type SaveResult = { ok: true } | { ok: false; reason: 'unavailable' | 'write_failed' };

export function saveData(data: AppData, storage: StorageLike | null = getBrowserStorage()): SaveResult {
  if (storage === null) return { ok: false, reason: 'unavailable' };
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch {
    return { ok: false, reason: 'write_failed' };
  }
}

/**
 * 실제로 쓸 수 있는지 시험한다. 읽기는 되는데 쓰기만 막힌 브라우저(일부 사생활 보호 모드)가 있어서
 * getItem 성공만으로는 판단할 수 없다.
 */
export function canPersist(storage: StorageLike | null = getBrowserStorage()): boolean {
  if (storage === null) return false;
  try {
    storage.setItem(PROBE_KEY, '1');
    storage.removeItem(PROBE_KEY);
    return true;
  } catch {
    return false;
  }
}
