/**
 * 개발·시연용 도구. 화면 맨 아래 접힌 상태로 둬서 평소에는 눈에 띄지 않게 한다.
 * - 예시 2건: 요구사항정의서 FR-02 예시 (목표 100,000엔, 달성률 100%)
 * - 예시 8건: 여러 건일 때의 목록·보유 형태 점검용 (목표 300,000엔, 달성률 81.6%(내림 표시))
 * - 전체 초기화: 상태 머신을 "목표 미설정"부터 다시 시연할 때
 */
import type { SampleKind } from '../dev/sampleData';

interface DevToolsProps {
  hasData: boolean;
  onLoadSample: (kind: SampleKind) => void;
  onReset: () => void;
}

const SAMPLE_BUTTONS: readonly [SampleKind, string][] = [
  ['fr02', '예시 2건 (FR-02)'],
  ['many', '예시 8건'],
];

export default function DevTools({ hasData, onLoadSample, onReset }: DevToolsProps) {
  return (
    <details className="dev-tools">
      <summary>개발·시연용</summary>
      <div className="dev-tools__body">
        {SAMPLE_BUTTONS.map(([kind, label]) => (
          <button
            key={kind}
            type="button"
            className="button button--small"
            onClick={() => {
              if (!hasData || window.confirm(`지금 목표와 기록을 지우고 ${label} 데이터로 바꿀까요?`)) {
                onLoadSample(kind);
              }
            }}
          >
            {label}
          </button>
        ))}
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
