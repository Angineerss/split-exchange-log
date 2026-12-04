/**
 * 바텀 시트 (기록 추가·수정). <dialog>의 showModal을 써서 배경을 어둡게 하고 포커스를 시트 안에 가둔다.
 * Esc·바깥(어두운 배경) 누르기는 닫기로 처리한다.
 *
 * 열릴 때는 시트 안의 [data-autofocus] 요소(제목)로 포커스를 옮긴다. 입력 칸에 바로 포커스를 주면
 * 휴대폰에서 키보드·날짜 선택기가 갑자기 열리기 때문이다.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface BottomSheetProps {
  open: boolean;
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
}

export default function BottomSheet({ open, labelledBy, onClose, children }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    }
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // 어두운 배경을 누르면 클릭 대상이 <dialog> 자신이 된다.
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet__body">
        <div className="sheet__handle" aria-hidden="true" />
        {open && children}
      </div>
    </dialog>
  );
}
