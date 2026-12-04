/**
 * 하단 탭 바 (현황 / 기록 / 설정). 떠 있는 유리 알약, 선택한 탭만 파랑으로 채운다.
 * 라우터 없이 App의 탭 상태값 하나로 화면을 바꾼다.
 */
import type { ReactNode } from 'react';

export type TabKey = 'status' | 'records' | 'settings';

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
  {
    key: 'settings',
    label: '설정',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="3.2" />
        <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M5.5 18.5l1.8-1.8M16.7 7.3l1.8-1.8" />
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
