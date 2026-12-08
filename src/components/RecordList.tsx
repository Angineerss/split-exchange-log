/**
 * F-04 기록 목록 (BR-03): 날짜순(오래된 것부터), 건별 환율 표시. 한 유리 패널 안에 두 줄짜리 행으로 줄지어 놓는다.
 * 기록 탭은 화면 높이에 고정되고 이 목록 안에서만 스크롤된다(오른쪽 › 가 "누르면 수정·삭제" 표시).
 * F-07: 기록을 누르면 바텀 시트가 열려 수정·삭제할 수 있다 (시트는 RecordSheet).
 * F-10: 날짜 옆에 환전 수단 태그 (없으면 "미분류").
 * F-13: 건별 환율이 상식 범위를 크게 벗어난 기록에는 "금액을 다시 확인해 주세요" 경고를 남긴다.
 * 건별 환율은 저장하지 않고 매번 krw·foreign에서 계산하므로 수정·삭제 후에도 값이 어긋나지 않는다.
 */
import { displayRate } from '../domain/calc';
import { formatForeign, formatKrw, rateParts } from '../domain/format';
import { sortByDate } from '../domain/records';
import { METHOD_LABELS, UNCLASSIFIED_LABEL } from '../domain/types';
import type { Currency, ExchangeRecord } from '../domain/types';
import { RATE_CHECK_MESSAGE, isRateSuspicious } from '../domain/validate';

interface RecordListProps {
  records: readonly ExchangeRecord[];
  currency: Currency;
  onSelect: (record: ExchangeRecord) => void;
}

export default function RecordList({ records, currency, onSelect }: RecordListProps) {
  return (
    <ol className="glass record-list">
      {sortByDate(records).map((r) => {
        const rate = displayRate(r, currency);
        const rateText = rate === null ? null : rateParts(rate, currency);
        return (
          <li key={r.id}>
            <button type="button" className="record-row" onClick={() => onSelect(r)}>
              <span className="record-row__main">
                <span className="record-row__line">
                  <span className="record-row__date">
                    {r.date}
                    <span className={r.method === null ? 'method-tag method-tag--none' : 'method-tag'}>
                      {r.method === null ? UNCLASSIFIED_LABEL : METHOD_LABELS[r.method]}
                    </span>
                  </span>
                  <span className="record-row__foreign">{formatForeign(r.foreign, currency)}</span>
                </span>
                <span className="record-row__line">
                  {rateText ? (
                    <span className="record-row__rate">
                      환율 <strong>{rateText.value}</strong> {rateText.unit}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="record-row__krw">{formatKrw(r.krw)}</span>
                </span>
                {isRateSuspicious(r, currency) && (
                  <span className="record-row__warn">⚠ 환율이 평소 범위를 크게 벗어납니다. {RATE_CHECK_MESSAGE}.</span>
                )}
              </span>
              <span className="record-row__chevron" aria-hidden="true">
                ›
              </span>
              <span className="visually-hidden">수정·삭제</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
