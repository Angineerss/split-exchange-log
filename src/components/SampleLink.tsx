/**
 * 첫 화면 [시작하기] 위 한 줄: "처음이라면 예시 데이터로 둘러보기".
 * 구현·시연을 확인하는 사람이 직접 입력하지 않고 바로 현황·기록 화면을 볼 수 있게 배포본에서도 보인다.
 * 불러오는 것은 요구사항정의서 FR-02 예시(목표 100,000엔 + 2건 → 920.00원/100엔, 100%)라 검증 기준과 바로 맞대어 볼 수 있다.
 * 첫 화면에는 지울 기록이 없으므로 확인 창 없이 바로 불러온다. 다시 비우려면 목표 수정 시트 맨 아래 "개발·시연용 → 전체 초기화".
 */
export default function SampleLink({ onLoad }: { onLoad: () => void }) {
  return (
    <p className="backup-link sample-link">
      처음이라면
      <button type="button" className="backup-link__action sample-link__action" onClick={onLoad}>
        예시 데이터로 둘러보기
      </button>
    </p>
  );
}
