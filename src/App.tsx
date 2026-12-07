/**
 * 화면 배치: 하단 탭 3개(현황 / 기록 / 설정) + 기록 추가·수정 바텀 시트. (Figma "· 토스 스타일" 프레임)
 * 라우터 없이 탭 상태값 하나로 전환한다.
 *
 * 탭을 나눈 만큼 각 탭은 아이폰 한 화면(Safari 주소창 포함 393×659)에 스크롤 없이 들어가야 한다.
 * - 화면 높이(100dvh)에 고정한 세로 배치: 제목 → 내용 → 경고 문구(맨 아래, 탭 바 바로 위)
 * - 기록 탭은 목록 칸 안에서만 스크롤된다. 추가 버튼은 제목 줄 오른쪽 [＋ 추가]
 * - 저장 결과 안내는 내용을 밀어내지 않도록 탭 바 위에 잠깐 뜨는 토스트로 보여 준다
 *
 * 앱 상태(목표 미설정 → 기록 없음 → 진행 중 → 목표 달성)에 따라 구성이 바뀐다.
 * - 목표 미설정: 탭 바 없이 목표 설정(+ 새 기기용 백업 불러오기)만
 * - 기록 없음: 현황 탭은 "아직 기록이 없습니다" 안내만, 기록 탭은 빈 목록 + 제목 줄 [＋ 추가]
 * - 진행 중·목표 달성: 현황 탭에 누적 외화·달성률·요약 카드·보유 형태
 *
 * 경고 문구(NFR-01)는 세 탭 모두 맨 아래에 한 줄 요약으로 두고, 누르면 원문이 펼쳐진다.
 */
import { useEffect, useState } from 'react';
import BackupBar from './components/BackupBar';
import DevTools from './components/DevTools';
import FormulaDetails from './components/FormulaDetails';
import GoalSetup from './components/GoalSetup';
import MethodBreakdown from './components/MethodBreakdown';
import PageHeader from './components/PageHeader';
import RecordList from './components/RecordList';
import RecordSheet from './components/RecordSheet';
import type { SheetState } from './components/RecordSheet';
import StorageNotice from './components/StorageNotice';
import SummaryCards from './components/SummaryCards';
import TabBar from './components/TabBar';
import type { TabKey } from './components/TabBar';
import Toast from './components/Toast';
import type { Notice } from './components/Toast';
import WarningBanner from './components/WarningBanner';
import { fr02SampleData } from './dev/sampleData';
import { APP_STATE_LABELS, appReducer, deriveAppState, isCurrencyLocked } from './domain/appState';
import type { AppAction } from './domain/appState';
import { summarize } from './domain/calc';
import { describeData } from './domain/format';
import { createRecord, updateRecord } from './domain/records';
import { emptyData } from './domain/types';
import type { AppData, ExchangeRecord } from './domain/types';
import { RATE_CHECK_MESSAGE, isRateSuspicious } from './domain/validate';
import type { RecordValue } from './domain/validate';
import { canPersist, loadData, saveData } from './storage/localStore';

export default function App() {
  const [initial] = useState(loadData);
  const [writable] = useState(() => initial.status !== 'unavailable' && canPersist());
  const [data, setData] = useState(initial.data);
  const [saveFailed, setSaveFailed] = useState(false);
  /** 데이터를 통째로 바꾼 횟수. <main>의 key로 써서 열려 있던 수정 폼 등 화면 상태를 함께 초기화한다. */
  const [revision, setRevision] = useState(0);
  /** 토스트 안내 (저장·수정·삭제·불러오기 결과). 잠시 뒤, 또는 다음 동작이나 탭 이동 때 지운다. */
  const [notice, setNotice] = useState<Notice | null>(null);
  const [tab, setTab] = useState<TabKey>('status');
  const [sheet, setSheet] = useState<SheetState>(null);
  /** 처음 열었을 때는 제목으로 포커스를 옮기지 않고, 탭을 바꿨을 때만 옮긴다 */
  const [navigated, setNavigated] = useState(false);

  /**
   * 모든 데이터 변경은 이 함수 하나를 거친다: 리듀서로 다음 데이터를 만들고 → 화면 갱신 → 바로 저장.
   * (사용자 동작마다 한 번만 저장하도록 이펙트 대신 이벤트 처리 안에서 저장한다.)
   */
  // 토스트는 잠깐만 띄운다. 환율 경고가 붙은 안내는 읽을 시간을 더 준다.
  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => setNotice(null), notice.tone === 'warn' ? 7000 : 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function dispatch(action: AppAction) {
    setNotice(null);
    const next = appReducer(data, action);
    if (next === data) return;
    setData(next);
    setSaveFailed(!saveData(next).ok);
    if (action.type === 'data/replace') {
      setRevision((r) => r + 1);
      setSheet(null);
    }
  }

  function goTab(next: TabKey) {
    setNavigated(true);
    setTab(next);
    setNotice(null);
    window.scrollTo({ top: 0 });
  }

  /** F-08 불러오기 확정: 통째로 교체하고, 현황 탭 맨 위에서 바뀐 결과와 안내를 보여 준다. */
  function importData(next: AppData) {
    dispatch({ type: 'data/replace', data: next });
    setTab('status');
    setNotice({ text: `백업 파일을 불러왔습니다. ${describeData(next)}`, tone: 'ok' });
    window.scrollTo({ top: 0 });
  }

  function savedNotice(verb: string, value: RecordValue): Notice {
    const currency = data.goal?.currency ?? 'JPY';
    const warn = isRateSuspicious(value, currency);
    return {
      text: warn
        ? `${value.date} 기록을 ${verb}. 환율이 평소 범위를 크게 벗어납니다. ${RATE_CHECK_MESSAGE}.`
        : `${value.date} 기록을 ${verb}.`,
      tone: warn ? 'warn' : 'ok',
    };
  }

  function addRecord(value: RecordValue) {
    dispatch({ type: 'record/add', record: createRecord(value) });
    setSheet(null);
    setNotice(savedNotice('저장했습니다', value));
  }

  function editRecord(record: ExchangeRecord, value: RecordValue) {
    dispatch({ type: 'record/update', record: updateRecord(record, value) });
    setSheet(null);
    setNotice(savedNotice('수정했습니다', value));
  }

  function deleteRecord(record: ExchangeRecord) {
    dispatch({ type: 'record/delete', id: record.id });
    setSheet(null);
    setNotice({ text: `${record.date} 기록을 삭제했습니다.`, tone: 'ok' });
  }

  const appState = deriveAppState(data);
  const goal = data.goal;
  const summary = goal === null ? null : summarize(data.records, goal);
  const focusTitle = navigated;

  const devTools = (
    <DevTools
      hasData={goal !== null || data.records.length > 0}
      onLoadSample={() => dispatch({ type: 'data/replace', data: fr02SampleData() })}
      onReset={() => dispatch({ type: 'data/replace', data: emptyData() })}
    />
  );

  const storageNotice = (
    <StorageNotice
      unavailable={!writable || saveFailed}
      corruptedReason={initial.status === 'corrupted' ? initial.reason : null}
    />
  );

  const toast = <Toast notice={notice} onDismiss={() => setNotice(null)} />;

  // 목표 미설정: 탭 바 없이 목표 설정만 (폼이 길어 이 화면만은 페이지 스크롤을 허용한다)
  if (goal === null || summary === null) {
    return (
      <div className="app" data-state={appState} data-tabs="off">
        {storageNotice}
        <main className="app-main" key={revision}>
          <PageHeader title="시작하기" meta="분할 환전 기록" focusOnMount={false} />
          <GoalSetup goal={null} currencyLocked={false} onSave={(g) => dispatch({ type: 'goal/set', goal: g })} />
          {/* F-08: 새 기기 등 목표가 없는 상태에서도 백업을 불러올 수 있게 */}
          <BackupBar data={data} onImport={importData} />
          <WarningBanner />
          {devTools}
        </main>
        {toast}
      </div>
    );
  }

  const currency = goal.currency;
  const toBackup = () => goTab('settings');
  const openAdd = () => setSheet({ mode: 'add' });

  return (
    <div className="app" data-state={appState} data-tab={tab}>
      {storageNotice}
      <main className="app-main" key={`${revision}-${tab}`}>
        {tab === 'status' && (
          <>
            <PageHeader
              title="환전 현황"
              meta={
                <>
                  <span>
                    {currency} · 기록 {data.records.length}건
                  </span>
                  <span className={`state-badge state-badge--${appState}`} title="현재 상태">
                    {APP_STATE_LABELS[appState]}
                  </span>
                </>
              }
              focusOnMount={focusTitle}
            />
            <SummaryCards
              summary={summary}
              currency={currency}
              targetAmount={goal.targetAmount}
              onAddFirst={() => {
                goTab('records');
                openAdd();
              }}
            />
            <MethodBreakdown records={data.records} currency={currency} />
            <WarningBanner onGoBackup={toBackup} />
          </>
        )}

        {tab === 'records' && (
          <>
            <PageHeader
              title="환전 기록"
              meta={`${data.records.length}건 · 오래된 순`}
              action={
                <button type="button" className="button button--header" onClick={openAdd}>
                  ＋ 추가
                </button>
              }
              focusOnMount={focusTitle}
            />
            {data.records.length > 0 ? (
              <RecordList
                records={data.records}
                currency={currency}
                onSelect={(record) => setSheet({ mode: 'edit', record })}
              />
            ) : (
              <div className="glass empty-state">
                <p className="empty-state__title">아직 기록이 없습니다</p>
                <p className="empty-state__hint">오른쪽 위 [＋ 추가]로 첫 환전을 기록해 보세요.</p>
              </div>
            )}
            <WarningBanner onGoBackup={toBackup} />
          </>
        )}

        {tab === 'settings' && (
          <>
            <PageHeader title="설정" meta="목표 · 백업 · 안내" focusOnMount={focusTitle} />
            <GoalSetup
              goal={goal}
              currencyLocked={isCurrencyLocked(data)}
              onSave={(g) => dispatch({ type: 'goal/set', goal: g })}
            />
            <BackupBar data={data} onImport={importData} />
            <FormulaDetails currency={currency} summary={summary} />
            <WarningBanner />
            {devTools}
          </>
        )}
      </main>

      {toast}
      <TabBar current={tab} onChange={goTab} />

      <RecordSheet
        sheet={sheet}
        currency={currency}
        onClose={() => setSheet(null)}
        onAdd={addRecord}
        onUpdate={editRecord}
        onDelete={deleteRecord}
      />
    </div>
  );
}
