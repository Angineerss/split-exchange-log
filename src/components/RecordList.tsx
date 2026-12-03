/**
 * F-04 기록 목록 (BR-03): 날짜순(오래된 것부터), 건별 환율 표시.
 * F-07 기록 수정·삭제 (BR-04): 기록마다 [수정] [삭제]. 수정은 그 자리에서 입력 폼으로 바뀌고,
 * 삭제는 확인 창을 거친다. 건별 환율은 저장하지 않고 매번 계산하므로 수정·삭제 후에도 값이 어긋나지 않는다.
 * F-10: 날짜 옆에 환전 수단 태그를 표시한다 (없으면 "미분류").
 * F-13: 건별 환율이 상식 범위를 크게 벗어난 기록에는 "금액을 다시 확인해 주세요" 경고를 남긴다.
 */
import { useState } from 'react';
import { recordRate } from '../domain/calc';
import { formatForeign, formatKrw, rateParts } from '../domain/format';
import { sortByDate, toFormInput, updateRecord } from '../domain/records';
import { METHOD_LABELS, UNCLASSIFIED_LABEL } from '../domain/types';
import { RATE_CHECK_MESSAGE, isRateSuspicious } from '../domain/validate';
import type { Currency, ExchangeRecord } from '../domain/types';
import ConfirmDialog from './ConfirmDialog';
import RecordForm from './RecordForm';

interface RecordListProps {
  records: readonly ExchangeRecord[];
  currency: Currency;
  onUpdate: (record: ExchangeRecord) => void;
  onDelete: (id: string) => void;
}

export default function RecordList({ records, currency, onUpdate, onDelete }: RecordListProps) {
  /** 지금 수정 중인 기록 (한 번에 하나만) */
  const [editingId, setEditingId] = useState<string | null>(null);
  /** 삭제 확인 창에 띄운 기록 */
  const [deleteTarget, setDeleteTarget] = useState<ExchangeRecord | null>(null);
  /** 수정·삭제 결과 안내 (화면 읽기 프로그램에도 읽힘) */
  const [message, setMessage] = useState('');

  const amountsText = (r: ExchangeRecord) => `${formatKrw(r.krw)} → ${formatForeign(r.foreign, currency)}`;

  return (
    <>
      <ol className="record-list">
        {sortByDate(records).map((r) => {
          if (r.id === editingId) {
            return (
              <li key={r.id} className="record-item record-item--editing">
                <RecordForm
                  currency={currency}
                  initial={toFormInput(r, currency)}
                  heading={`${r.date} 기록 수정`}
                  submitLabel="수정 저장"
                  onCancel={() => setEditingId(null)}
                  onSubmit={(value) => {
                    onUpdate(updateRecord(r, value));
                    setEditingId(null);
                    setMessage(`${value.date} 기록을 수정했습니다.`);
                  }}
                />
              </li>
            );
          }

          const rate = recordRate(r, currency);
          const rateText = rate === null ? null : rateParts(rate, currency);
          return (
            <li key={r.id} className="record-item">
              <div className="record-item__top">
                <span className="record-item__date">
                  {r.date}
                  <span className={r.method === null ? 'method-tag method-tag--none' : 'method-tag'}>
                    {r.method === null ? UNCLASSIFIED_LABEL : METHOD_LABELS[r.method]}
                  </span>
                </span>
                {rateText && (
                  <span className="record-item__rate">
                    <span className="record-item__rate-label">환율 </span>
                    {rateText.value}
                    <span className="record-item__unit">{rateText.unit}</span>
                  </span>
                )}
              </div>
              <div className="record-item__bottom">
                <p className="record-item__amounts">{amountsText(r)}</p>
                <div className="record-item__actions">
                  <button
                    type="button"
                    className="button button--compact"
                    aria-label={`${r.date} ${formatKrw(r.krw)} 기록 수정`}
                    onClick={() => {
                      setEditingId(r.id);
                      setMessage('');
                    }}
                  >
                    수정
                  </button>
                  <button
                    type="button"
                    className="button button--compact button--compact-danger"
                    aria-label={`${r.date} ${formatKrw(r.krw)} 기록 삭제`}
                    onClick={() => {
                      setDeleteTarget(r);
                      setMessage('');
                    }}
                  >
                    삭제
                  </button>
                </div>
              </div>
              {isRateSuspicious(r, currency) && (
                <p className="record-item__warn">⚠ 환율이 평소 범위를 크게 벗어납니다. {RATE_CHECK_MESSAGE}.</p>
              )}
            </li>
          );
        })}
      </ol>

      <p className="form-status" role="status">
        {message}
      </p>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="기록을 삭제할까요?"
        confirmLabel="삭제"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget !== null) {
            onDelete(deleteTarget.id);
            if (editingId === deleteTarget.id) setEditingId(null);
            setMessage(`${deleteTarget.date} 기록을 삭제했습니다.`);
          }
          setDeleteTarget(null);
        }}
      >
        {deleteTarget && (
          <>
            <p className="confirm-dialog__detail">
              {deleteTarget.date} · {amountsText(deleteTarget)}
            </p>
            <p>삭제하면 되돌릴 수 없고, 누적 외화·평균 환율·달성률이 다시 계산됩니다.</p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
