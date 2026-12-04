/**
 * F-03 현황 (BR-03, FR-02) + F-06 단위 표시 (NFR-02).
 * - 위: 누적 외화를 크게 + 달성률 막대 + "목표 … / n% 달성"
 * - 아래 2×2: 평균 환율(가중평균) · 투입 원화 · 남은 외화 · 기록 건수
 * 요구사항의 네 값(누적 외화·가중평균 환율·달성률·남은 외화)이 모두 한 화면에 보인다.
 * 기록 0건이면 카드 대신 "아직 기록이 없습니다" 안내만 표시한다.
 */
import type { Summary } from '../domain/calc';
import { foreignParts, formatForeign, formatPercent, krwParts, rateParts } from '../domain/format';
import type { Formatted } from '../domain/format';
import type { Currency } from '../domain/types';

interface SummaryCardsProps {
  summary: Summary;
  currency: Currency;
  targetAmount: number;
  /** 기록 0건일 때 [첫 기록 추가] 버튼 */
  onAddFirst: () => void;
}

function CardValue({ parts }: { parts: Formatted }) {
  return (
    <>
      <span className="card__number">{parts.value}</span>
      <span className="card__unit">{parts.unit}</span>
    </>
  );
}

export default function SummaryCards({ summary, currency, targetAmount, onAddFirst }: SummaryCardsProps) {
  if (summary.kind === 'empty') {
    return (
      <div className="glass empty-state" role="status">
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

  return (
    <>
      <section className="glass hero" aria-label="누적 외화와 달성률">
        <p className="hero__label">누적 외화</p>
        <p className="hero__amount">
          {total.value}
          <span className="hero__unit">{total.unit}</span>
        </p>
        <span className="progress" aria-hidden="true">
          <span className="progress__bar" style={{ width: `${Math.min(100, summary.achievementPct)}%` }} />
        </span>
        <div className="hero__foot">
          <span>목표 {formatForeign(targetAmount, currency)}</span>
          <span className="hero__pct">
            {formatPercent(summary.achievementPct)} 달성
            {summary.exceeded && <span className="badge badge--over">목표 초과</span>}
          </span>
        </div>
        {summary.reached && <p className="hero__reached">목표 금액을 모두 모았습니다.</p>}
      </section>

      <dl className="summary-grid">
        <div className="glass card">
          <dt className="card__label">평균 환율</dt>
          <dd className="card__value">
            <CardValue parts={rateParts(summary.weightedRate, currency)} />
          </dd>
          <dd className="card__sub">가중평균 (총 원화 ÷ 총 외화)</dd>
        </div>
        <div className="glass card">
          <dt className="card__label">투입 원화</dt>
          <dd className="card__value">
            <CardValue parts={krwParts(summary.totalKrw)} />
          </dd>
        </div>
        <div className="glass card">
          <dt className="card__label">남은 외화</dt>
          <dd className="card__value">
            <CardValue parts={foreignParts(summary.remaining, currency)} />
          </dd>
          <dd className="card__sub">{summary.reached ? '목표 달성' : '목표까지'}</dd>
        </div>
        <div className="glass card">
          <dt className="card__label">기록</dt>
          <dd className="card__value">
            <CardValue parts={{ value: String(summary.recordCount), unit: '건' }} />
          </dd>
        </div>
      </dl>
    </>
  );
}
