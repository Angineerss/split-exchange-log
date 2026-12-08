/**
 * F-03 현황 (BR-03, FR-02) + F-06 단위 표시 (NFR-02).
 * - 위(히어로): 누적 외화를 크게 + 오른쪽 위 "n% 달성" + 달성률 막대 + "목표 … ✎ / 남은 외화 …"
 *   "목표 …"를 누르면 목표 수정 시트가 열린다(설정 탭을 없애면서 옮겨 옴).
 * - 아래: 가중평균 환율 한 칸. "은행 앱과 왜 다른가요?"(F-09)는 평소 접혀 있고 누르면 한 문장 설명이
 *   말풍선으로 뜬다(화면 높이를 늘리지 않도록 아래 카드 위에 겹쳐 띄운다).
 * 요구사항의 네 값(누적 외화·가중평균 환율·달성률·남은 외화)이 모두 스크롤 없이 한 화면에 보인다.
 * 기록 0건이면 카드 대신 "아직 기록이 없습니다" 안내만 표시한다.
 */
import { useId, useState } from 'react';
import type { Summary } from '../domain/calc';
import { foreignParts, formatForeign, formatPercent, rateParts } from '../domain/format';
import type { Currency } from '../domain/types';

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

export default function SummaryCards({ summary, currency, targetAmount, onAddFirst, onEditGoal }: SummaryCardsProps) {
  const noteId = useId();
  const [noteOpen, setNoteOpen] = useState(false);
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
      <section className="glass hero" aria-label="누적 외화와 달성률">
        <div className="hero__top">
          <p className="hero__label">누적 외화</p>
          <span className="hero__pct">
            {formatPercent(summary.achievementPct)} 달성
            {summary.exceeded && <span className="badge badge--over">목표 초과</span>}
          </span>
        </div>
        <p className="hero__amount">
          {total.value}
          <span className="hero__unit">{total.unit}</span>
        </p>
        <span className="progress" aria-hidden="true">
          <span className="progress__bar" style={{ width: `${Math.min(100, summary.achievementPct)}%` }} />
        </span>
        <div className="hero__foot">
          <GoalButton text={goalText} onClick={onEditGoal} />
          {summary.reached ? (
            <span className="hero__reached">목표 금액을 모두 모았습니다</span>
          ) : (
            <span>
              남은 외화 <strong className="hero__remaining">{formatForeign(summary.remaining, currency)}</strong>
            </span>
          )}
        </div>
      </section>

      <section className="glass card rate-card" aria-labelledby={`${noteId}-label`}>
        <div className="rate-card__top">
          <h2 id={`${noteId}-label`} className="card__label">
            가중평균 환율
          </h2>
          <button
            type="button"
            className="info-toggle"
            aria-expanded={noteOpen}
            aria-controls={noteId}
            onClick={() => setNoteOpen((v) => !v)}
          >
            은행 앱과 왜 다른가요?
            <span className="info-toggle__chevron" aria-hidden="true">
              ›
            </span>
          </button>
        </div>
        <p className="card__value">
          <span className="card__number">{weighted.value}</span>
          <span className="card__unit">{weighted.unit}</span>
        </p>
        <p id={noteId} className="rate-card__note" hidden={!noteOpen}>
          {BANK_DIFF_TEXT}
        </p>
      </section>
    </>
  );
}
