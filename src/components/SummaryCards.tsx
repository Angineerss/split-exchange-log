/**
 * F-03 요약 카드 4개 (BR-03, FR-02) + F-06 단위 표시 (NFR-02).
 * 누적 외화 · 가중평균 환율 · 달성률 · 남은 외화를 2×2로 보여 준다.
 * 기록 0건이면 카드 대신 "아직 기록이 없습니다" 안내만 표시한다.
 */
import type { Summary } from '../domain/calc';
import { foreignParts, formatPercent, rateParts } from '../domain/format';
import type { Formatted } from '../domain/format';
import type { Currency } from '../domain/types';

interface SummaryCardsProps {
  summary: Summary;
  currency: Currency;
}

function Amount({ parts }: { parts: Formatted }) {
  return (
    <>
      <span className="card__number">{parts.value}</span>
      <span className="card__unit">{parts.unit}</span>
    </>
  );
}

export default function SummaryCards({ summary, currency }: SummaryCardsProps) {
  if (summary.kind === 'empty') {
    return (
      <div className="empty-state" role="status">
        <p className="empty-state__title">아직 기록이 없습니다</p>
        <p className="empty-state__hint">
          환전 기록을 입력하면 누적 외화·평균 환율·달성률·남은 외화가 계산됩니다.
        </p>
      </div>
    );
  }

  const barWidth = Math.min(100, summary.achievementPct);

  return (
    <dl className="summary-grid">
      <div className="card">
        <dt className="card__label">누적 외화</dt>
        <dd className="card__value">
          <Amount parts={foreignParts(summary.totalForeign, currency)} />
        </dd>
        <dd className="card__sub">{summary.recordCount}건 합계</dd>
      </div>

      <div className="card">
        <dt className="card__label">가중평균 환율</dt>
        <dd className="card__value">
          <Amount parts={rateParts(summary.weightedRate, currency)} />
        </dd>
        <dd className="card__sub">총 원화 ÷ 총 외화</dd>
      </div>

      <div className="card">
        <dt className="card__label">달성률</dt>
        <dd className="card__value">
          <span className="card__number">{formatPercent(summary.achievementPct)}</span>
          {summary.exceeded && <span className="badge badge--over">목표 초과</span>}
        </dd>
        <dd className="card__sub">
          <span className="progress" aria-hidden="true">
            <span className="progress__bar" style={{ width: `${barWidth}%` }} />
          </span>
        </dd>
      </div>

      <div className="card">
        <dt className="card__label">남은 외화</dt>
        <dd className="card__value">
          <Amount parts={foreignParts(summary.remaining, currency)} />
        </dd>
        <dd className="card__sub">{summary.reached ? '목표 달성' : '목표까지'}</dd>
      </div>
    </dl>
  );
}
