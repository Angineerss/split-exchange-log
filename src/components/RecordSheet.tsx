/**
 * 기록 탭의 바텀 시트: 기록 추가(F-02) · 수정(F-07) · 삭제(F-07, 확인 창).
 * 열려 있는 시트 종류는 App이 상태로 들고 있다 ("＋ 환전 기록 추가" 또는 목록에서 기록 누르기).
 */
import { useId, useState } from 'react';
import { formatForeign, formatKrw } from '../domain/format';
import { toFormInput } from '../domain/records';
import type { Currency, ExchangeRecord } from '../domain/types';
import type { RecordValue } from '../domain/validate';
import BottomSheet from './BottomSheet';
import ConfirmDialog from './ConfirmDialog';
import RecordForm from './RecordForm';

export type SheetState = { mode: 'add' } | { mode: 'edit'; record: ExchangeRecord } | null;

interface RecordSheetProps {
  sheet: SheetState;
  currency: Currency;
  onClose: () => void;
  onAdd: (value: RecordValue) => void;
  onUpdate: (record: ExchangeRecord, value: RecordValue) => void;
  onDelete: (record: ExchangeRecord) => void;
}

export default function RecordSheet({ sheet, currency, onClose, onAdd, onUpdate, onDelete }: RecordSheetProps) {
  const headingId = useId();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const editing = sheet?.mode === 'edit' ? sheet.record : null;

  return (
    <>
      <BottomSheet open={sheet !== null} labelledBy={headingId} onClose={onClose}>
        {sheet?.mode === 'add' && (
          <RecordForm
            key="add"
            currency={currency}
            heading="환전 기록 추가"
            headingId={headingId}
            allowPaste
            onCancel={onClose}
            onSubmit={onAdd}
          />
        )}
        {editing && (
          <RecordForm
            key={editing.id}
            currency={currency}
            heading={`${editing.date} 기록 수정`}
            headingId={headingId}
            initial={toFormInput(editing, currency)}
            initialForeign={editing.foreign}
            submitLabel="수정 저장"
            onCancel={onClose}
            onSubmit={(value) => onUpdate(editing, value)}
            onDelete={() => setConfirmDelete(true)}
          />
        )}
      </BottomSheet>

      <ConfirmDialog
        open={confirmDelete && editing !== null}
        title="기록을 삭제할까요?"
        confirmLabel="삭제"
        destructive
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          setConfirmDelete(false);
          if (editing) onDelete(editing);
        }}
      >
        {editing && (
          <>
            <p className="confirm-dialog__detail">
              {editing.date} · {formatKrw(editing.krw)} → {formatForeign(editing.foreign, currency)}
            </p>
            <p>삭제하면 되돌릴 수 없고, 누적 외화·평균 환율·달성률이 다시 계산됩니다.</p>
          </>
        )}
      </ConfirmDialog>
    </>
  );
}
