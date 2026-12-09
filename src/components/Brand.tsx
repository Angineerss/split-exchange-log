/**
 * 앱 이름과 마크. 모든 화면 맨 위에 작게 두어 "웹페이지가 아니라 앱"임을 드러낸다.
 * 이름 "교환지갑": 교환학생의 지갑 + 교환(환전)한 외화를 담는 지갑.
 * 마크: 파란 둥근 사각형 안에 흰 지갑(반투명 뚜껑 + 파란 똑딱 단추). Figma "교환지갑 로고 시안" B.
 * 같은 그림을 public/favicon.svg와 홈 화면 아이콘(public/icons)에도 쓴다.
 */
import type { ReactNode } from 'react';

export const APP_NAME = '교환지갑';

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
      <rect x="7.7" y="7.7" width="16.6" height="8" rx="2.6" fill="#fff" fillOpacity="0.55" />
      <rect x="6.4" y="10.25" width="19.2" height="14.1" rx="3.2" fill="#fff" />
      <rect x="19.85" y="15.05" width="5.75" height="4.5" rx="1.6" fill="#2965f9" />
      <circle cx="22.72" cy="17.28" r="0.98" fill="#fff" />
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
