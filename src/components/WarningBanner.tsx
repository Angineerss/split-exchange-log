/**
 * F-05 경고 문구 상시 표시 (NFR-01). 첫 줄은 요구사항정의서 문구 그대로 쓴다.
 * 탭 구조에서는 현황·기록·설정 세 탭 모두의 아래쪽에 둔다
 * (정의서 검증 기준: "기록 입력 화면과 현황 화면을 열면 경고 문구가 보인다").
 *
 * F-08: 백업 버튼이 설정 탭으로 옮겨 갔으므로, 현황·기록 탭에서는 [설정에서 백업하기] 링크를 붙여
 * 입력 화면에서도 백업으로 바로 갈 수 있게 한다.
 */
export const WARNING_TEXT =
  '⚠ 주의: 기록은 이 기기의 브라우저에만 저장되어 기기 변경·브라우저 데이터 삭제 시 사라지며, 공용 PC에서는 다른 사람에게 남을 수 있습니다';

interface WarningBannerProps {
  /** 있으면 "설정에서 백업하기" 링크를 보여 준다 */
  onGoBackup?: () => void;
}

export default function WarningBanner({ onGoBackup }: WarningBannerProps) {
  return (
    <aside className="warning-banner" aria-label="주의">
      <p>{WARNING_TEXT}</p>
      {onGoBackup && (
        <button type="button" className="warning-banner__link" onClick={onGoBackup}>
          설정에서 JSON으로 백업하기 ›
        </button>
      )}
    </aside>
  );
}
