/**
 * 탭마다 맨 위 제목 (작은 머리말 + 큰 제목) + 안내 영역.
 * 탭을 바꾸면 제목으로 포커스를 옮겨 화면 읽기 프로그램이 새 화면을 알 수 있게 한다.
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

export interface Notice {
  text: string;
  tone: 'ok' | 'warn';
}

interface PageHeaderProps {
  eyebrow: ReactNode;
  title: string;
  /** 처음 화면이 아니라 탭을 바꿔 들어왔을 때만 true */
  focusOnMount: boolean;
  notice: Notice | null;
}

export default function PageHeader({ eyebrow, title, focusOnMount, notice }: PageHeaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount) titleRef.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  return (
    <>
      <header className="page-header">
        <p className="page-header__eyebrow">{eyebrow}</p>
        <h1 ref={titleRef} tabIndex={-1} className="page-header__title">
          {title}
        </h1>
      </header>
      {/* 안내 영역은 항상 두고 내용만 바꿔야 화면 읽기 프로그램이 새 안내를 읽어 준다 */}
      <div role="status">
        {notice && (
          <p className={notice.tone === 'warn' ? 'app-notice app-notice--warn' : 'app-notice'}>{notice.text}</p>
        )}
      </div>
    </>
  );
}
