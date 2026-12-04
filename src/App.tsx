/**
 * 화면 배치. 앱 상태(목표 미설정 → 기록 없음 → 진행 중 → 목표 달성)에 따라 보여 줄 컴포넌트를 바꾼다.
 *
 * 한 화면 구성: [경고] → [목표] → 현황(요약 카드) → 기록 입력(+백업 버튼) → 기록 목록
 * BR-03 "한 화면에서 확인"을 따르고, 기록을 저장하면 바로 위 요약 카드가 다시 계산되는 것이 보이도록 했다.
 * 목록을 맨 아래에 둬서 기록이 늘어도 입력 칸이 아래로 밀리지 않는다.
 */
import { useState } from 'react';
import BackupBar from './components/BackupBar';
import DevTools from './components/DevTools';
import FormulaDetails from './components/FormulaDetails';
import GoalSetup from './components/GoalSetup';
import MethodBreakdown from './components/MethodBreakdown';
import RecordForm from './components/RecordForm';
import RecordList from './components/RecordList';
import StorageNotice from './components/StorageNotice';
import SummaryCards from './components/SummaryCards';
import WarningBanner from './components/WarningBanner';
import { fr02SampleData } from './dev/sampleData';
import { APP_STATE_LABELS, appReducer, deriveAppState, isCurrencyLocked } from './domain/appState';
import type { AppAction } from './domain/appState';
import { summarize } from './domain/calc';
import { describeData } from './domain/format';
import { createRecord } from './domain/records';
import { emptyData } from './domain/types';
import type { AppData } from './domain/types';
import { canPersist, loadData, saveData } from './storage/localStore';

export default function App() {
  const [initial] = useState(loadData);
  const [writable] = useState(() => initial.status !== 'unavailable' && canPersist());
  const [data, setData] = useState(initial.data);
  const [saveFailed, setSaveFailed] = useState(false);
  /** 데이터를 통째로 바꾼 횟수. <main>의 key로 써서 열려 있던 수정 폼 등 화면 상태를 함께 초기화한다. */
  const [revision, setRevision] = useState(0);
  /** 화면 위쪽 안내 (예: 백업 불러오기 완료). 다음 동작 때 지운다. */
  const [notice, setNotice] = useState<string | null>(null);
  /** 목록에서 수정·삭제한 횟수. 추가 폼의 지난 저장 안내를 지우는 데 쓴다. */
  const [listChangeCount, setListChangeCount] = useState(0);

  /**
   * 모든 데이터 변경은 이 함수 하나를 거친다: 리듀서로 다음 데이터를 만들고 → 화면 갱신 → 바로 저장.
   * (사용자 동작마다 한 번만 저장하도록 이펙트 대신 이벤트 처리 안에서 저장한다.)
   */
  function dispatch(action: AppAction) {
    setNotice(null);
    const next = appReducer(data, action);
    if (next === data) return;
    setData(next);
    setSaveFailed(!saveData(next).ok);
    if (action.type === 'data/replace') setRevision((r) => r + 1);
  }

  /** F-08 불러오기 확정: 통째로 교체하고, 맨 위로 올려 바뀐 현황과 안내를 보여 준다. */
  function importData(next: AppData) {
    dispatch({ type: 'data/replace', data: next });
    setNotice(`백업 파일을 불러왔습니다. ${describeData(next)}`);
    window.scrollTo({ top: 0 });
  }

  const appState = deriveAppState(data);
  const goal = data.goal;
  const summary = goal === null ? null : summarize(data.records, goal);

  return (
    <div className="app" data-state={appState}>
      <header className="app-header">
        <h1 className="app-header__title">분할 환전 기록</h1>
        <span className={`state-badge state-badge--${appState}`} title="현재 상태">
          {APP_STATE_LABELS[appState]}
        </span>
      </header>

      <WarningBanner />
      <StorageNotice
        unavailable={!writable || saveFailed}
        corruptedReason={initial.status === 'corrupted' ? initial.reason : null}
      />
      {/* 안내 영역은 항상 두고 내용만 바꿔야 화면 읽기 프로그램이 새 안내를 읽어 준다 */}
      <div role="status">{notice && <p className="app-notice">{notice}</p>}</div>

      <main className="app-main" key={revision}>
        {goal === null ? (
          <>
            <GoalSetup
              key="goal-create"
              goal={null}
              currencyLocked={false}
              onSave={(g) => dispatch({ type: 'goal/set', goal: g })}
            />
            {/* F-08: 새 기기 등 목표가 없는 상태에서도 백업을 불러올 수 있게 */}
            <section className="panel" aria-label="백업 불러오기">
              <BackupBar data={data} onImport={importData} />
            </section>
          </>
        ) : (
          <>
            <GoalSetup
              key="goal-view"
              goal={goal}
              currencyLocked={isCurrencyLocked(data)}
              onSave={(g) => dispatch({ type: 'goal/set', goal: g })}
            />

            <section className="panel" aria-labelledby="status-title">
              <h2 id="status-title">현황</h2>
              {appState === 'goal_reached' && (
                <p className="reached-note" role="status">
                  목표 금액을 모두 모았습니다.
                </p>
              )}
              {summary && (
                <>
                  <SummaryCards summary={summary} currency={goal.currency} />
                  <FormulaDetails currency={goal.currency} summary={summary} />
                </>
              )}
              <MethodBreakdown records={data.records} currency={goal.currency} />
            </section>

            <section className="panel" aria-labelledby="form-title">
              <h2 id="form-title">환전 기록 추가</h2>
              <RecordForm
                currency={goal.currency}
                onSubmit={(value) => dispatch({ type: 'record/add', record: createRecord(value) })}
                noticeResetKey={listChangeCount}
              />
              <BackupBar data={data} onImport={importData} />
            </section>

            {data.records.length > 0 && (
              <section className="panel" aria-labelledby="list-title">
                <h2 id="list-title">
                  기록 목록 <span className="panel__count">{data.records.length}건 · 날짜순</span>
                </h2>
                <RecordList
                  records={data.records}
                  currency={goal.currency}
                  onUpdate={(record) => {
                    dispatch({ type: 'record/update', record });
                    setListChangeCount((n) => n + 1);
                  }}
                  onDelete={(id) => {
                    dispatch({ type: 'record/delete', id });
                    setListChangeCount((n) => n + 1);
                  }}
                />
              </section>
            )}
          </>
        )}
      </main>

      <footer className="app-footer">
        <DevTools
          hasData={goal !== null || data.records.length > 0}
          onLoadSample={() => dispatch({ type: 'data/replace', data: fr02SampleData() })}
          onReset={() => dispatch({ type: 'data/replace', data: emptyData() })}
        />
      </footer>
    </div>
  );
}
