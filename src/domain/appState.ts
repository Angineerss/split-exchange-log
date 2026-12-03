/**
 * 앱 상태 머신 (수업 6장 행동 모델링의 상태 다이어그램과 1:1 대응).
 *
 * 상태는 따로 저장하지 않고 목표·기록 데이터에서 계산해 낸다(deriveAppState).
 * 데이터를 바꾸는 사건(이벤트)은 appReducer의 액션으로만 일어난다.
 *
 *   [시작] ──▶ 목표 미설정
 *   목표 미설정 ──목표 설정──▶ 기록 없음
 *   기록 없음   ──기록 추가 [누적 < 목표]──▶ 진행 중
 *   기록 없음   ──기록 추가 [누적 ≥ 목표]──▶ 목표 달성
 *   진행 중     ──기록 추가·수정 / 목표 수정 [누적 ≥ 목표]──▶ 목표 달성
 *   진행 중     ──마지막 기록 삭제──▶ 기록 없음
 *   목표 달성   ──기록 수정·삭제 / 목표 수정 [누적 < 목표]──▶ 진행 중
 *   목표 달성   ──마지막 기록 삭제──▶ 기록 없음
 *   (모든 상태)  ──전체 초기화──▶ 목표 미설정
 */
import { summarize } from './calc';
import type { AppData, ExchangeRecord, Goal } from './types';

export type AppState = 'goal_unset' | 'no_records' | 'in_progress' | 'goal_reached';

export const APP_STATE_LABELS: Record<AppState, string> = {
  goal_unset: '목표 미설정',
  no_records: '기록 없음',
  in_progress: '진행 중',
  goal_reached: '목표 달성',
};

export function deriveAppState(data: Pick<AppData, 'goal' | 'records'>): AppState {
  if (data.goal === null) return 'goal_unset';
  if (data.records.length === 0) return 'no_records';
  const summary = summarize(data.records, data.goal);
  return summary.kind === 'ok' && summary.reached ? 'goal_reached' : 'in_progress';
}

/** F-01: 기록이 1건이라도 있으면 통화를 잠그고 목표 금액만 바꿀 수 있다. */
export function isCurrencyLocked(data: Pick<AppData, 'records'>): boolean {
  return data.records.length > 0;
}

export type AppAction =
  /** F-01 목표 설정·수정 */
  | { type: 'goal/set'; goal: Goal }
  /** F-02 기록 추가 */
  | { type: 'record/add'; record: ExchangeRecord }
  /** F-07 기록 수정 (1순위, 화면은 아직 없음) */
  | { type: 'record/update'; record: ExchangeRecord }
  /** F-07 기록 삭제 (1순위, 화면은 아직 없음) */
  | { type: 'record/delete'; id: string }
  /** 데이터 통째 교체: F-08 불러오기, 예시 데이터, 전체 초기화 */
  | { type: 'data/replace'; data: AppData };

/**
 * 순수 리듀서. 규칙에 어긋나는 액션은 무시하고 원래 객체를 그대로 돌려준다
 * (호출하는 쪽은 `next === prev`로 "바뀐 것 없음"을 알 수 있다).
 */
export function appReducer(data: AppData, action: AppAction): AppData {
  switch (action.type) {
    case 'goal/set': {
      const locked =
        data.goal !== null && isCurrencyLocked(data) && action.goal.currency !== data.goal.currency;
      if (locked) return data;
      return { ...data, goal: action.goal };
    }
    case 'record/add': {
      // 목표(통화)가 없으면 외화 단위를 알 수 없으므로 기록을 받지 않는다.
      if (data.goal === null) return data;
      return { ...data, records: [...data.records, action.record] };
    }
    case 'record/update': {
      if (!data.records.some((r) => r.id === action.record.id)) return data;
      return {
        ...data,
        records: data.records.map((r) => (r.id === action.record.id ? action.record : r)),
      };
    }
    case 'record/delete': {
      if (!data.records.some((r) => r.id === action.id)) return data;
      return { ...data, records: data.records.filter((r) => r.id !== action.id) };
    }
    case 'data/replace':
      return action.data;
  }
}
