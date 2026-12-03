/**
 * 확인 창 (F-07 삭제 확인, 이후 F-08 불러오기 덮어쓰기 확인에도 재사용).
 *
 * 브라우저 기본 confirm() 대신 <dialog>를 쓰는 이유:
 * - 일부 앱 내 브라우저(메신저 링크로 연 웹뷰 등)에서 기본 확인 창이 막히거나 다르게 보일 수 있다.
 * - 문구·버튼 모양을 앱과 맞추고, 위험한 동작(삭제)을 빨간 버튼으로 구분할 수 있다.
 *
 * 처음 포커스는 [취소]에 둔다(실수로 Enter를 눌러도 지워지지 않게). Esc·바깥 영역 누르기도 취소로 처리한다.
 */
import { useEffect, useId, useRef } from 'react';
import type { ReactNode } from 'react';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  /** 되돌릴 수 없는 동작이면 확인 버튼을 빨간색으로 */
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = '취소',
  destructive = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  // open 값과 실제 <dialog> 상태를 맞춘다 (showModal은 DOM API라 이펙트에서 호출).
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-body`}
      onCancel={(e) => {
        // Esc: 브라우저가 직접 닫지 않게 막고 상태로 닫는다.
        e.preventDefault();
        onCancel();
      }}
      onClick={(e) => {
        // 바깥(배경) 영역을 누르면 클릭 대상이 <dialog> 자신이 된다.
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="confirm-dialog__body">
        <h2 id={`${id}-title`} className="confirm-dialog__title">
          {title}
        </h2>
        <div id={`${id}-body`} className="confirm-dialog__message">
          {children}
        </div>
        <div className="actions">
          <button type="button" className="button button--ghost" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`button ${destructive ? 'button--danger' : 'button--primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
