/**
 * F-11 보유 형태별 외화: 카드 / 현금 / 계좌 / 미분류로 나눠 금액과 비중을 막대로 보여 준다.
 * F-10 태그 기준이 "보유 형태"라서, 이 표는 "지금 외화를 어떤 형태로 얼마나 들고 있나"가 된다.
 * 가중평균 환율은 수단별로 나누지 않고 항상 전체 기록으로 계산한다(요약 카드 그대로).
 */
import { holdingRows } from '../domain/calc';
import type { MethodKey } from '../domain/calc';
import { formatForeign, formatPercent } from '../domain/format';
import { METHOD_LABELS, UNCLASSIFIED_LABEL } from '../domain/types';
import type { Currency, ExchangeRecord } from '../domain/types';

interface MethodBreakdownProps {
  records: readonly ExchangeRecord[];
  currency: Currency;
}

const labelOf = (key: MethodKey) => (key === 'unclassified' ? UNCLASSIFIED_LABEL : METHOD_LABELS[key]);

export default function MethodBreakdown({ records, currency }: MethodBreakdownProps) {
  const rows = holdingRows(records, currency);
  if (rows.length === 0) return null;

  const onlyUnclassified = rows.length === 1 && rows[0].key === 'unclassified';

  return (
    <section className="glass panel method-breakdown" aria-labelledby="method-breakdown-title">
      <h2 id="method-breakdown-title" className="panel__title">
        보유 형태
      </h2>
      {onlyUnclassified ? (
        <p className="hint">
          기록에 환전 수단(카드·현금·계좌)을 고르면 어떤 형태로 얼마나 들고 있는지 나눠 보여 줍니다.
        </p>
      ) : (
        <ul className="method-breakdown__list">
          {rows.map((row) => (
            <li key={row.key} className={`method-row method-row--${row.key}`}>
              <span className="method-row__label">{labelOf(row.key)}</span>
              <span className="method-row__bar" aria-hidden="true">
                <span style={{ width: `${row.sharePct}%` }} />
              </span>
              <span className="method-row__value">
                <span className="method-row__amount">{formatForeign(row.amount, currency)}</span>
                <span className="method-row__share">{formatPercent(row.sharePct)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
