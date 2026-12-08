/**
 * 탭마다 맨 위 제목 한 줄: 큰 제목 + 옆에 작은 정보(통화·건수·상태) + 오른쪽 끝 동작 버튼(선택).
 * 한 화면에 스크롤 없이 들어가도록 머리말 줄을 따로 두지 않고 제목 줄에 합쳤다.
 * 탭을 바꾸면 제목으로 포커스를 옮겨 화면 읽기 프로그램이 새 화면을 알 수 있게 한다.
 * (저장·수정·삭제 결과 안내는 내용을 밀어내지 않도록 Toast로 옮겼다.)
 */
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  /** 제목 옆 작은 정보 */
  meta?: ReactNode;
  /** 오른쪽 끝 버튼 (예: 기록 탭의 [＋ 추가]) */
  action?: ReactNode;
  /** 처음 화면이 아니라 탭을 바꿔 들어왔을 때만 true */
  focusOnMount: boolean;
  /** 제목과 작은 정보를 두 줄로 (첫 화면) */
  stacked?: boolean;
  /** 화면에는 숨기고 화면 읽기 프로그램에만 (현황 탭: 앱 이름 줄이 제목 역할) */
  hidden?: boolean;
}

export default function PageHeader({ title, meta, action, focusOnMount, stacked, hidden }: PageHeaderProps) {
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focusOnMount) titleRef.current?.focus({ preventScroll: true });
  }, [focusOnMount]);

  return (
    <header className={['page-header', stacked && 'page-header--stacked', hidden && 'visually-hidden'].filter(Boolean).join(' ')}>
      <h1 ref={titleRef} tabIndex={-1} className="page-header__title">
        {title}
      </h1>
      {meta && <p className="page-header__meta">{meta}</p>}
      {action && <div className="page-header__action">{action}</div>}
    </header>
  );
}
