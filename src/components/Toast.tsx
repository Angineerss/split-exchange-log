/**
 * 저장·수정·삭제·불러오기 결과 안내. 탭 바 바로 위에 떠서 잠시 보였다 사라진다.
 * 예전에는 제목 아래에 끼어들어 내용을 아래로 밀어냈는데, 한 화면 배치에서는 그만큼 넘치게 되어 띄워서 보여 준다.
 *
 * 안내 영역(role="status")은 항상 두고 내용만 바꿔야 화면 읽기 프로그램이 새 안내를 읽어 준다.
 * 누르면 바로 닫힌다. 사라지는 시간은 App이 정한다(경고는 더 길게).
 */
export interface Notice {
  text: string;
  tone: 'ok' | 'warn';
}

interface ToastProps {
  notice: Notice | null;
  onDismiss: () => void;
}

export default function Toast({ notice, onDismiss }: ToastProps) {
  return (
    <div className="toast-region" role="status">
      {notice && (
        <button
          type="button"
          className={notice.tone === 'warn' ? 'toast toast--warn' : 'toast'}
          onClick={onDismiss}
          aria-label={`${notice.text} (누르면 닫힘)`}
        >
          {notice.text}
        </button>
      )}
    </div>
  );
}
