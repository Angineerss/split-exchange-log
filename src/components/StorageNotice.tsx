/**
 * 저장소 상태 안내 (NFR-01 보조).
 * - 쓸 수 없는 환경: "이 브라우저에서는 저장되지 않습니다"
 * - 손상된 값: 빈 상태로 시작했고 원본은 따로 보관했다고 알린다.
 */
interface StorageNoticeProps {
  unavailable: boolean;
  corruptedReason: string | null;
}

export default function StorageNotice({ unavailable, corruptedReason }: StorageNoticeProps) {
  if (!unavailable && corruptedReason === null) return null;
  return (
    <div className="storage-notice" role="alert">
      {unavailable && (
        <p>
          <strong>이 브라우저에서는 저장되지 않습니다.</strong> 사생활 보호 모드이거나 저장 공간이 막혀
          있습니다. 이 화면을 닫으면 입력한 기록이 사라집니다.
        </p>
      )}
      {corruptedReason !== null && (
        <p>
          <strong>저장된 기록을 읽지 못해 빈 상태로 시작합니다.</strong> ({corruptedReason}) 원래 데이터는
          이 브라우저에 따로 보관해 두었습니다.
        </p>
      )}
    </div>
  );
}
