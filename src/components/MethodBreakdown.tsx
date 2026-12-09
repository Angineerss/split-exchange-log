/**
 * F-11 보유 형태별 외화: 카드 / 현금 / 계좌 / 미분류로 나눠 비중을 한 줄 막대로 보여 준다.
 * 제목 줄 오른쪽에 범례(● 카드 50%), 막대 아래에 금액을 막대와 같은 순서로 둔다.
 * (형태마다 막대를 한 줄씩 그리던 방식은 현황 탭이 한 화면에 들어가지 않아 바꿨다.)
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
      {/* 제목 줄 오른쪽에 범례(● 카드 50%), 막대 아래에 금액 — 예전 2열 범례보다 한 줄 낮다 */}
      <div className="method-breakdown__head">
        <h2 id="method-breakdown-title" className="panel__title panel__title--small">
          보유 형태
        </h2>
        {!onlyUnclassified && (
          <ul className="method-legend">
            {rows.map((row) => (
              <li key={row.key} className="method-legend__item">
                <span className={`method-legend__dot stack-bar__seg--${row.key}`} aria-hidden="true" />
                {labelOf(row.key)} {formatPercent(row.sharePct)}
              </li>
            ))}
          </ul>
        )}
      </div>
      {onlyUnclassified ? (
        <p className="hint">기록에 보유 형태(카드·현금·계좌)를 고르면 나눠서 보여 줘요.</p>
      ) : (
        <>
          {/* 한 줄 막대를 비중대로 나눠 칠한다. 숫자는 범례·금액 줄에 모두 있으므로 막대는 장식으로 둔다 */}
          <span className="stack-bar" aria-hidden="true">
            {rows.map((row) => (
              <span
                key={row.key}
                className={`stack-bar__seg stack-bar__seg--${row.key}`}
                style={{ flexGrow: row.sharePct }}
              />
            ))}
          </span>
          {/* 금액은 막대와 같은 순서로 양 끝에 맞춘다 */}
          <ul className="method-amounts">
            {rows.map((row) => (
              <li key={row.key}>
                <span className="visually-hidden">{labelOf(row.key)} </span>
                {formatForeign(row.amount, currency)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
