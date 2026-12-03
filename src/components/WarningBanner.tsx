/**
 * F-05 경고 문구 상시 표시 (NFR-01). 첫 줄은 요구사항정의서 문구 그대로 쓴다.
 * F-08 백업 기능이 생겨 백업 안내 한 줄을 덧붙였다.
 */
export const WARNING_TEXT =
  '⚠ 주의: 기록은 이 기기의 브라우저에만 저장되어 기기 변경·브라우저 데이터 삭제 시 사라지며, 공용 PC에서는 다른 사람에게 남을 수 있습니다';

export const BACKUP_HINT = '[JSON 내보내기]로 수시로 백업해 두세요.';

export default function WarningBanner() {
  return (
    <aside className="warning-banner" aria-label="주의">
      <p>{WARNING_TEXT}</p>
      <p className="warning-banner__backup">{BACKUP_HINT}</p>
    </aside>
  );
}
