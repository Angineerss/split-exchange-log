/**
 * 하단 탭 바 (현황 / 기록). 떠 있는 유리 알약, 선택한 탭만 파랑으로 채운다.
 * 설정 탭은 없앴다: 목표 수정은 현황의 "목표 …"를 눌러서, 백업은 기록 탭에서 한다.
 * 라우터 없이 App의 탭 상태값 하나로 화면을 바꾼다.
 */
import type { ReactNode } from 'react';

export type TabKey = 'status' | 'records';

interface TabBarProps {
  current: TabKey;
  onChange: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string; icon: ReactNode }[] = [
  {
    key: 'status',
    label: '현황',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    ),
  },
  {
    key: 'records',
    label: '기록',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
        <path d="M5 7h14M5 12h14M5 17h14" />
      </svg>
    ),
  },
];

export default function TabBar({ current, onChange }: TabBarProps) {
  return (
    <nav className="tab-bar" aria-label="화면 이동">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          type="button"
          className="tab-bar__item"
          aria-current={current === tab.key ? 'page' : undefined}
          onClick={() => onChange(tab.key)}
        >
          {tab.icon}
          <span>{tab.label}</span>
        </button>
      ))}
    </nav>
  );
}
