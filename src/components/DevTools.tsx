/**
 * 개발·시연용 도구. 화면 맨 아래 접힌 상태로 둬서 평소에는 눈에 띄지 않게 한다.
 * - 예시 데이터 넣기: 요구사항정의서 FR-02 예시 2건 (목표 100,000엔)
 * - 전체 초기화: 상태 머신을 "목표 미설정"부터 다시 시연할 때
 */
interface DevToolsProps {
  hasData: boolean;
  onLoadSample: () => void;
  onReset: () => void;
}

export default function DevTools({ hasData, onLoadSample, onReset }: DevToolsProps) {
  return (
    <details className="dev-tools">
      <summary>개발·시연용</summary>
      <div className="dev-tools__body">
        <button
          type="button"
          className="button button--small"
          onClick={() => {
            if (!hasData || window.confirm('지금 목표와 기록을 지우고 FR-02 예시 데이터로 바꿀까요?')) {
              onLoadSample();
            }
          }}
        >
          예시 데이터 넣기
        </button>
        <button
          type="button"
          className="button button--small"
          disabled={!hasData}
          onClick={() => {
            if (window.confirm('목표와 모든 기록을 지울까요? 되돌릴 수 없습니다.')) onReset();
          }}
        >
          전체 초기화
        </button>
      </div>
    </details>
  );
}
