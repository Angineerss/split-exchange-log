import { describe, expect, it } from 'vitest';
import { APP_STATE_LABELS, appReducer, deriveAppState, isCurrencyLocked } from './appState';
import type { AppAction } from './appState';
import { emptyData } from './types';
import type { AppData, ExchangeRecord } from './types';

function rec(id: string, krw: number, foreign: number): ExchangeRecord {
  return { id, date: '2026-11-01', krw, foreign, method: null, createdAt: '2026-11-01T00:00:00.000Z' };
}

function run(start: AppData, ...actions: AppAction[]): AppData {
  return actions.reduce(appReducer, start);
}

describe('상태 머신: 목표 미설정 → 기록 없음 → 진행 중 → 목표 달성', () => {
  it('처음에는 목표 미설정', () => {
    expect(deriveAppState(emptyData())).toBe('goal_unset');
  });

  it('사건(액션)에 따라 상태가 차례로 바뀌고, 삭제하면 되돌아간다', () => {
    const states: string[] = [];
    let data = emptyData();
    const step = (action: AppAction) => {
      data = appReducer(data, action);
      states.push(deriveAppState(data));
    };

    step({ type: 'goal/set', goal: { currency: 'JPY', targetAmount: 100_000 } });
    step({ type: 'record/add', record: rec('a', 450_000, 50_000) });
    step({ type: 'record/add', record: rec('b', 470_000, 50_000) });
    step({ type: 'record/delete', id: 'b' });
    step({ type: 'record/delete', id: 'a' });
    step({ type: 'data/replace', data: emptyData() });

    expect(states).toEqual([
      'no_records',
      'in_progress',
      'goal_reached',
      'in_progress',
      'no_records',
      'goal_unset',
    ]);
  });

  it('첫 기록만으로 목표를 채우면 기록 없음 → 목표 달성으로 바로 간다', () => {
    const data = run(
      emptyData(),
      { type: 'goal/set', goal: { currency: 'JPY', targetAmount: 50_000 } },
      { type: 'record/add', record: rec('a', 450_000, 50_000) },
    );
    expect(deriveAppState(data)).toBe('goal_reached');
  });

  it('목표 금액을 바꾸면 진행 중 ↔ 목표 달성이 바뀐다', () => {
    const inProgress = run(
      emptyData(),
      { type: 'goal/set', goal: { currency: 'JPY', targetAmount: 100_000 } },
      { type: 'record/add', record: rec('a', 450_000, 50_000) },
    );
    expect(deriveAppState(inProgress)).toBe('in_progress');

    const lowered = appReducer(inProgress, {
      type: 'goal/set',
      goal: { currency: 'JPY', targetAmount: 50_000 },
    });
    expect(deriveAppState(lowered)).toBe('goal_reached');

    const raised = appReducer(lowered, {
      type: 'goal/set',
      goal: { currency: 'JPY', targetAmount: 200_000 },
    });
    expect(deriveAppState(raised)).toBe('in_progress');
  });

  it('F-07 기록을 수정하면 누적이 바뀌어 목표 달성 ↔ 진행 중이 바뀐다', () => {
    const reached = run(
      emptyData(),
      { type: 'goal/set', goal: { currency: 'JPY', targetAmount: 100_000 } },
      { type: 'record/add', record: rec('a', 450_000, 50_000) },
      { type: 'record/add', record: rec('b', 470_000, 50_000) },
    );
    expect(deriveAppState(reached)).toBe('goal_reached');

    const lowered = appReducer(reached, { type: 'record/update', record: rec('b', 480_000, 45_000) });
    expect(deriveAppState(lowered)).toBe('in_progress');

    const restored = appReducer(lowered, { type: 'record/update', record: rec('b', 470_000, 50_000) });
    expect(deriveAppState(restored)).toBe('goal_reached');
  });

  it('상태 이름은 다이어그램과 같은 한국어로 표시한다', () => {
    expect(Object.values(APP_STATE_LABELS)).toEqual(['목표 미설정', '기록 없음', '진행 중', '목표 달성']);
  });
});

describe('F-01 통화 잠금', () => {
  const withRecord = run(
    emptyData(),
    { type: 'goal/set', goal: { currency: 'JPY', targetAmount: 100_000 } },
    { type: 'record/add', record: rec('a', 450_000, 50_000) },
  );

  it('기록이 있으면 통화 변경 액션을 무시한다', () => {
    expect(isCurrencyLocked(withRecord)).toBe(true);
    const next = appReducer(withRecord, {
      type: 'goal/set',
      goal: { currency: 'EUR', targetAmount: 1_000 },
    });
    expect(next).toBe(withRecord);
  });

  it('기록이 없으면 통화를 바꿀 수 있다', () => {
    const noRecords = appReducer(withRecord, { type: 'record/delete', id: 'a' });
    expect(isCurrencyLocked(noRecords)).toBe(false);
    const next = appReducer(noRecords, {
      type: 'goal/set',
      goal: { currency: 'EUR', targetAmount: 1_000 },
    });
    expect(next.goal).toEqual({ currency: 'EUR', targetAmount: 1_000 });
  });
});

describe('리듀서 방어 규칙', () => {
  it('목표가 없으면 기록을 받지 않는다', () => {
    const start = emptyData();
    expect(appReducer(start, { type: 'record/add', record: rec('a', 1, 1) })).toBe(start);
  });

  it('F-07 수정: 같은 id의 기록을 바꾸고, 없는 id면 그대로 둔다', () => {
    const data = run(
      emptyData(),
      { type: 'goal/set', goal: { currency: 'JPY', targetAmount: 100_000 } },
      { type: 'record/add', record: rec('a', 450_000, 50_000) },
    );
    const updated = appReducer(data, { type: 'record/update', record: rec('a', 460_000, 50_000) });
    expect(updated.records).toEqual([rec('a', 460_000, 50_000)]);
    expect(appReducer(data, { type: 'record/update', record: rec('zzz', 1, 1) })).toBe(data);
    expect(appReducer(data, { type: 'record/delete', id: 'zzz' })).toBe(data);
  });
});
