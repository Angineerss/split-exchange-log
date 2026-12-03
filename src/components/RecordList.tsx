/**
 * F-04 기록 목록 (BR-03): 날짜순(오래된 것부터), 건별 환율 표시.
 * 건별 환율은 저장하지 않고 매번 krw·foreign에서 계산한다.
 *
 * TODO(F-07): 각 기록에 [수정] [삭제] 버튼. 삭제는 확인 창을 거친 뒤 'record/delete' 액션,
 *             수정은 RecordForm을 재사용해 'record/update' 액션 (리듀서는 이미 구현·테스트됨).
 * TODO(F-10): 환전 수단 태그를 기록 옆에 표시 (없으면 "미분류").
 */
import { recordRate } from '../domain/calc';
import { formatForeign, formatKrw, rateParts } from '../domain/format';
import { sortByDate } from '../domain/records';
import type { Currency, ExchangeRecord } from '../domain/types';

interface RecordListProps {
  records: readonly ExchangeRecord[];
  currency: Currency;
}

export default function RecordList({ records, currency }: RecordListProps) {
  return (
    <ol className="record-list">
      {sortByDate(records).map((r) => {
        const rate = recordRate(r, currency);
        const rateText = rate === null ? null : rateParts(rate, currency);
        return (
          <li key={r.id} className="record-item">
            <div className="record-item__top">
              <span className="record-item__date">{r.date}</span>
              {rateText && (
                <span className="record-item__rate">
                  <span className="record-item__rate-label">환율 </span>
                  {rateText.value}
                  <span className="record-item__unit">{rateText.unit}</span>
                </span>
              )}
            </div>
            <p className="record-item__amounts">
              {formatKrw(r.krw)} → {formatForeign(r.foreign, currency)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
