/**
 * 앱 이름과 마크. 모든 화면 맨 위에 작게 두어 "웹페이지가 아니라 앱"임을 드러낸다.
 * 이름 "모모": 외화를 "모으다"에서 따온 두 글자 반복 이름 (부르기 쉽고 입에 붙게).
 * 마크: 파란 둥근 사각형 안에 웃는 흰 얼굴 — 눈은 노란 동전 두 개, 입은 파란 미소. Figma "모모 로고 시안" D.
 * 같은 그림을 public/favicon.svg와 홈 화면 아이콘(public/icons)에도 쓴다.
 */
import type { ReactNode } from 'react';

export const APP_NAME = '모모';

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
      <circle cx="16" cy="16" r="10.9" fill="#fff" />
      <circle cx="12.3" cy="14.2" r="2.1" fill="#ffd25e" />
      <circle cx="19.7" cy="14.2" r="2.1" fill="#ffd25e" />
      <path d="M13.1 19.2Q16 21.8 18.9 19.2" fill="none" stroke="#2965f9" strokeWidth="1.3" strokeLinecap="round" />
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
