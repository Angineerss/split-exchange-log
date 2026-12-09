/**
 * F-05 경고 문구 상시 표시 (NFR-01). 첫 화면·현황·기록 탭 모두의 맨 아래(탭 바 바로 위)에 상자 없이 작은 글자 한 줄로 둔다
 * (정의서 검증 기준: "기록 입력 화면과 현황 화면을 열면 경고 문구가 보인다").
 *
 * 한 화면에 스크롤 없이 들어가도록 평소에는 한 줄 요약만 보이고, 누르면 요구사항정의서 문구 그대로인
 * 원문(WARNING_TEXT)이 펼쳐진다.
 *
 * F-08: 백업 버튼은 기록 탭에 있으므로, 현황 탭에서는 [백업하기 ›] 링크를 붙여 바로 갈 수 있게 한다.
 */
import { useId, useState } from 'react';

export const WARNING_TEXT =
  '⚠ 주의: 기록은 이 기기의 브라우저에만 저장되어 기기 변경·브라우저 데이터 삭제 시 사라지며, 공용 PC에서는 다른 사람에게 남을 수 있습니다';

/** 접혀 있을 때 보이는 한 줄 요약 */
export const WARNING_SUMMARY = '⚠ 기록은 이 기기에만 저장돼요';

interface WarningBannerProps {
  /** 있으면 "백업" 링크를 보여 준다 */
  onGoBackup?: () => void;
}

export default function WarningBanner({ onGoBackup }: WarningBannerProps) {
  const id = useId();
  const [open, setOpen] = useState(false);

  return (
    <aside className="warning-banner" aria-label="주의">
      <div className="warning-banner__row">
        <button
          type="button"
          className="warning-banner__toggle"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
        >
          <span>{WARNING_SUMMARY}</span>
          <span className="warning-banner__chevron" aria-hidden="true">
            ›
          </span>
        </button>
        {onGoBackup && (
          <button type="button" className="warning-banner__link" onClick={onGoBackup}>
            백업하기 ›
          </button>
        )}
      </div>
      <p id={id} className="warning-banner__full" hidden={!open}>
        {WARNING_TEXT}
      </p>
    </aside>
  );
}
