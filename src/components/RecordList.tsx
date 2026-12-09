/**
 * F-04 기록 목록 (BR-03): 날짜순(오래된 것부터), 건별 환율 표시. 한 유리 패널 안에 줄지어 놓는다.
 * 모양은 Figma 시안 B(거래내역형, 토스 송금 내역과 같은 결):
 *   (수단 아이콘)  카드로 환전                      +50,000엔
 *                  11월 2일 · 900.00원/100엔        기준 −1.8%
 * 기록 탭은 화면 높이에 고정되고 이 목록 안에서만 스크롤된다.
 * F-07: 줄을 누르면 바텀 시트가 열려 수정·삭제할 수 있다 (시트는 RecordSheet).
 * F-10: 환전 수단은 왼쪽 아이콘과 "카드로/현금으로/계좌로 환전"으로 보인다 (예전 미분류 기록은 회색 ? 아이콘).
 * F-13: 건별 환율이 상식 범위를 크게 벗어난 기록에는 "금액을 다시 확인해 주세요" 경고를 남긴다.
 * 기준환율을 받아 왔으면 오른쪽 아래에 "기준 +1.1%"(그날 매매기준율보다 더 낸 비율)를 빨강·초록 글자로 붙인다.
 */
import { describeDiff } from '../domain/benchmark';
import type { RecordBenchmark } from '../domain/benchmark';
import { displayRate } from '../domain/calc';
import { formatForeign, formatRate } from '../domain/format';
import { sortByDate, todayString } from '../domain/records';
import type { Currency, ExchangeMethod, ExchangeRecord } from '../domain/types';
import { RATE_CHECK_MESSAGE, isRateSuspicious } from '../domain/validate';

interface RecordListProps {
  records: readonly ExchangeRecord[];
  currency: Currency;
  /** 기록 id → 그날 기준환율 비교. 아직 없으면 null */
  benchmark: ReadonlyMap<string, RecordBenchmark> | null;
  onSelect: (record: ExchangeRecord) => void;
}

type MethodKind = ExchangeMethod | 'none';

/** 조사까지 붙인 제목 (현금은 받침이 있어 "으로") */
const TITLES: Record<MethodKind, string> = {
  travel_card: '카드로 환전',
  bank_cash: '현금으로 환전',
  account: '계좌로 환전',
  none: '환전 (수단 미분류)',
};

/** 36×36 동그라미 안에 들어가는 선 아이콘 (색은 CSS에서 수단별로) */
const ICON_PATHS: Record<MethodKind, string> = {
  // 카드: 둥근 사각형 + 마그네틱 줄
  travel_card: 'M10 12.5h16a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM8 16.5h20',
  // 현금: 지폐 + 가운데 동그라미
  bank_cash: 'M9 12h18a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V13a1 1 0 0 1 1-1zM18 15.4a2.6 2.6 0 1 1 0 5.2 2.6 2.6 0 0 1 0-5.2z',
  // 계좌: 은행 건물 (지붕 + 기둥 셋 + 바닥)
  account: 'M9 15.5L18 10l9 5.5M10.5 17.5v6M15.5 17.5v6M20.5 17.5v6M25.5 17.5v6M8.5 25.5h19',
  // 미분류: 물음표
  none: 'M15 14.5a3 3 0 1 1 4.2 2.75c-.75.33-1.2 1-1.2 1.8v.45M18 23.2v.3',
};

function MethodIcon({ kind }: { kind: MethodKind }) {
  return (
    <svg className={`record-row__icon record-row__icon--${kind}`} width="40" height="40" viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="18" />
      <path d={ICON_PATHS[kind]} />
    </svg>
  );
}

/** "2026-11-02" → "11월 2일" (올해가 아니면 "2025년 12월 30일") */
function displayDate(date: string, thisYear: string): string {
  const [y, m, d] = date.split('-');
  const md = `${Number(m)}월 ${Number(d)}일`;
  return y === thisYear ? md : `${y}년 ${md}`;
}

function BenchText({ diffPct }: { diffPct: number }) {
  const d = describeDiff(diffPct);
  const sign = d.tone === 'worse' ? '+' : d.tone === 'better' ? '−' : '±';
  const spoken =
    d.tone === 'even' ? '기준환율과 같음' : `기준환율보다 ${d.pct} ${d.tone === 'worse' ? '더 냄' : '싸게 바꿈'}`;
  return (
    <span className={`record-row__bench record-row__bench--${d.tone}`}>
      <span aria-hidden="true">
        기준 {sign}
        {d.pct}
      </span>
      <span className="visually-hidden">{spoken}</span>
    </span>
  );
}

export default function RecordList({ records, currency, benchmark, onSelect }: RecordListProps) {
  const thisYear = todayString().slice(0, 4);
  return (
    <ol className="glass record-list">
      {sortByDate(records).map((r) => {
        const kind: MethodKind = r.method ?? 'none';
        const rate = displayRate(r, currency);
        const bench = benchmark?.get(r.id);
        const sub = [displayDate(r.date, thisYear), rate === null ? null : formatRate(rate, currency)]
          .filter(Boolean)
          .join(' · ');
        return (
          <li key={r.id}>
            <button type="button" className="record-row" onClick={() => onSelect(r)}>
              <MethodIcon kind={kind} />
              <span className="record-row__main">
                <span className="record-row__line">
                  <span className="record-row__title">{TITLES[kind]}</span>
                  <span className="record-row__foreign">+{formatForeign(r.foreign, currency)}</span>
                </span>
                <span className="record-row__line">
                  <span className="record-row__sub">{sub}</span>
                  {bench && <BenchText diffPct={bench.diffPct} />}
                </span>
                {isRateSuspicious(r, currency) && (
                  <span className="record-row__warn">⚠ 환율이 평소 범위를 크게 벗어납니다. {RATE_CHECK_MESSAGE}.</span>
                )}
              </span>
              <span className="visually-hidden">수정·삭제</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
