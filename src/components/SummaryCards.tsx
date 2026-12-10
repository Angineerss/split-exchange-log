/**
 * F-03 현황 (BR-03, FR-02) + F-06 단위 표시 (NFR-02).
 * - 위(히어로): 상자 없이 배경 위에 누적 외화를 크게 + 달성률 막대 + "목표 … ✎ / n% 달성 · 남은 …"
 *   "목표 …"를 누르면 목표 수정 시트가 열린다(설정 탭을 없애면서 옮겨 옴).
 *   목표를 다 모아도 "남은 0엔"을 그대로 보여 준다(FR-02 기대 결과 "100% · 남은 0엔").
 * - 아래: "내 환율"(가중평균 환율) 카드. 같은 카드 아래 칸(구분선 하나)에 ↑ 아이콘 + "기준환율보다 0.2% 더 냈어요" /
 *   "약 1,400원 · 같은 날 기준 918.60원/100엔" (Figma 블록 시안 A "한 카드로 합치기". 기준환율은 /api/rates에서 받아 온다). "은행 앱과 왜 다른가요?"(F-09)는 오른쪽 작은 ? 버튼으로 접혀 있고 누르면
 *   한 문장 설명이 말풍선으로 뜬다(화면 높이를 늘리지 않도록 아래 카드 위에 겹쳐 띄운다).
 * 요구사항의 네 값(누적 외화·가중평균 환율·달성률·남은 외화)이 모두 스크롤 없이 한 화면에 보인다.
 * 기록 0건이면 카드 대신 "아직 기록이 없습니다" 안내만 표시한다.
 */
import { useEffect, useId, useState } from 'react';
import { describeDiff } from '../domain/benchmark';
import type { Summary } from '../domain/calc';
import { foreignParts, formatForeign, formatKrw, formatPercent, formatRate, rateParts } from '../domain/format';
import type { Currency } from '../domain/types';
import type { BenchmarkView } from '../rates/useBenchmark';

/** F-09 한 문장 요약: 가중평균 vs 단순평균, 수수료·우대율 */
export const BANK_DIFF_TEXT =
  '은행 앱은 그날의 고시 환율이지만, 여기는 많이 바꾼 날에 더 무게를 둔 가중평균(단순평균 아님)에 수수료·우대율까지 반영된 실제 환율이라 달라요.';

interface SummaryCardsProps {
  summary: Summary;
  currency: Currency;
  targetAmount: number;
  /** 기록 0건일 때 [첫 기록 추가] 버튼 */
  onAddFirst: () => void;
  /** "목표 …"를 눌렀을 때 (목표 수정 시트) */
  onEditGoal: () => void;
  /** 기준환율 비교 (기록이 없으면 null) */
  benchmark: BenchmarkView | null;
}

const ICON_PATHS = {
  worse: 'M18 25V11M12 17l6-6 6 6', // ↑ 더 냄
  better: 'M18 11v14M12 19l6 6 6-6', // ↓ 싸게 바꿈
  even: 'M12 15h12M12 21h12', // = 같음
} as const;

/**
 * "내 환율" 카드 아래 칸의 비교 (Figma 블록 시안 A: 따로 상자 없이 구분선 아래): 왼쪽 동그라미 화살표 + 두 줄
 *   기준환율보다 0.2% 더 냈어요
 *   약 1,400원 · 같은 날 기준 918.60원/100엔
 * 빨강(더 냄)·초록(싸게 바꿈)은 아이콘과 강조 문구에만 쓴다.
 */
function DiffCard({ view, currency }: { view: BenchmarkView; currency: Currency }) {
  if (view.status !== 'ok') {
    return (
      <div className="diff-row" role="group" aria-label="같은 날 기준환율과 비교">
        <p className="diff-card__muted">
          {view.status === 'loading' ? '기준환율 불러오는 중…' : '기준환율을 불러오지 못했어요'}
        </p>
      </div>
    );
  }
  const { diffPct, extraKrw, benchRate } = view.result;
  const d = describeDiff(diffPct);
  const amount = `약 ${formatKrw(Math.round(Math.abs(extraKrw) / 100) * 100)}`;
  const bench = `같은 날 기준 ${formatRate(benchRate, currency)}`;
  return (
    <div className={`diff-row diff-card--${d.tone}`} role="group" aria-label="같은 날 기준환율과 비교">
      <svg className="diff-card__icon" width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="18" />
        <path d={ICON_PATHS[d.tone]} />
      </svg>
      <div className="diff-card__text">
        <p className="diff-card__title">
          {d.tone === 'worse' && (
            <>
              기준환율보다 <em>{d.pct} 더</em> 냈어요
            </>
          )}
          {d.tone === 'better' && (
            <>
              기준환율보다 <em>{d.pct} 싸게</em> 바꿨어요
            </>
          )}
          {d.tone === 'even' && '기준환율과 같은 환율이에요'}
        </p>
        <p className="diff-card__sub">
          {d.tone === 'even' ? bench : `${amount} · ${bench}`}
        </p>
      </div>
      {/* 개발 서버의 가상 환율일 때만 (줄바꿈이 생기지 않게 모서리에 작게) */}
      {view.mock && <span className="diff-card__mock">시연용 가상값</span>}
    </div>
  );
}

function GoalButton({ text, onClick }: { text: string; onClick: () => void }) {
  return (
    <button type="button" className="goal-link" onClick={onClick} aria-label={`${text} (목표 수정)`}>
      {text}
      <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
        <path d="M10.6 2.6l2.8 2.8L5.6 13.2H2.8v-2.8z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

export default function SummaryCards({
  summary,
  currency,
  targetAmount,
  onAddFirst,
  onEditGoal,
  benchmark,
}: SummaryCardsProps) {
  const noteId = useId();
  const [noteOpen, setNoteOpen] = useState(false);
  // 말풍선이 열려 있을 때만 Esc로 닫는다 (? 를 다시 눌러도 닫힌다)
  useEffect(() => {
    if (!noteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNoteOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [noteOpen]);
  const goalText = `목표 ${formatForeign(targetAmount, currency)}`;

  if (summary.kind === 'empty') {
    return (
      <div className="glass empty-state" role="status">
        <GoalButton text={goalText} onClick={onEditGoal} />
        <p className="empty-state__title">아직 기록이 없습니다</p>
        <p className="empty-state__hint">
          환전 기록을 입력하면 누적 외화·평균 환율·달성률·남은 외화가 계산됩니다.
        </p>
        <button type="button" className="button button--primary" onClick={onAddFirst}>
          ＋ 첫 환전 기록 추가
        </button>
      </div>
    );
  }

  const total = foreignParts(summary.totalForeign, currency);
  const weighted = rateParts(summary.weightedRate, currency);

  return (
    <>
      {/* 누적 외화는 상자 없이 배경 위에 크게. 달성률·남은 외화는 목표 줄 오른쪽에 한 번만 */}
      <section className="hero" aria-label="누적 외화와 달성률">
        <p className="hero__label">누적 외화</p>
        <p className="hero__amount">
          {total.value}
          <span className="hero__unit">{total.unit}</span>
        </p>
        <span className="progress" aria-hidden="true">
          <span className="progress__bar" style={{ width: `${Math.min(100, summary.achievementPct)}%` }} />
        </span>
        <div className="hero__foot">
          <GoalButton text={goalText} onClick={onEditGoal} />
          <span className="hero__status">
            <strong className="hero__pct">{formatPercent(summary.achievementPct)} 달성</strong>
            {' · '}남은 <strong className="hero__remaining">{formatForeign(summary.remaining, currency)}</strong>
            {summary.exceeded && <span className="badge badge--over">목표 초과</span>}
          </span>
        </div>
      </section>

      <section className="glass card rate-card" aria-label="내 환율">
        <div className="rate-card__top">
          <p className="my-rate">
            <span className="my-rate__label">내 환율</span>
            <span className="my-rate__value">
              {weighted.value}
              <span className="my-rate__unit">{weighted.unit}</span>
            </span>
          </p>
          {/* 좁은 화면에서도 "내 환율" 줄이 한 줄로 들어가도록 글자 대신 작은 ? 버튼 */}
          <button
            type="button"
            className="info-dot"
            aria-label="은행 앱과 왜 다른가요?"
            title="은행 앱과 왜 다른가요?"
            aria-expanded={noteOpen}
            aria-controls={noteId}
            onClick={() => setNoteOpen((v) => !v)}
          >
            <span className="info-dot__circle" aria-hidden="true">
              ?
            </span>
          </button>
        </div>
        <p id={noteId} className="rate-card__note" hidden={!noteOpen}>
          {BANK_DIFF_TEXT}
        </p>
        {benchmark && <DiffCard view={benchmark} currency={currency} />}
      </section>
    </>
  );
}
