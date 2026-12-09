/**
 * 앱 이름과 마크. 모든 화면 맨 위에 작게 두어 "웹페이지가 아니라 앱"임을 드러낸다.
 * 마크: 파란 둥근 사각형 안에 겹친 동전 두 개 — 여러 번 나눠 바꾼 외화를 "모은다"는 뜻.
 * 같은 그림을 public/favicon.svg와 홈 화면 아이콘(public/icons)에도 쓴다.
 */
import type { ReactNode } from 'react';

export const APP_NAME = '환모아';

export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand__mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="brand-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4a86ff" />
          <stop offset="1" stopColor="#1f57f0" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#brand-mark-bg)" />
      <circle cx="12.5" cy="18.5" r="6.5" fill="#fff" fillOpacity="0.55" />
      <circle cx="19.5" cy="13.5" r="6.5" fill="#fff" />
    </svg>
  );
}

interface AppBarProps {
  /** 오른쪽 끝에 둘 것 (지금은 쓰지 않음) */
  right?: ReactNode;
}

export default function AppBar({ right }: AppBarProps) {
  return (
    <div className="app-bar">
      <span className="brand">
        <BrandMark />
        <span className="brand__name">{APP_NAME}</span>
      </span>
      {right}
    </div>
  );
}
