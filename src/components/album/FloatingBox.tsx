'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const EDGE = 8; // 화면 가장자리와 띄우는 간격
const GAP = 8; // 기준 버튼과 띄우는 간격

/**
 * 기준 버튼 바로 위에 뜨는 작은 상자. 스크롤 영역에 잘리지 않게 뷰어(없으면 body)에 직접 그리고,
 * 가장자리에서는 화면 안쪽으로 밀어 넣는다.
 */
export default function FloatingBox({
  anchor,
  onClose,
  closeOnScroll = false,
  arrow = false,
  className = '',
  children,
  ...rest
}: {
  anchor: HTMLElement;
  onClose: () => void;
  closeOnScroll?: boolean;
  arrow?: boolean;
  className?: string;
  children: React.ReactNode;
} & Pick<React.HTMLAttributes<HTMLDivElement>, 'role' | 'aria-label'>) {
  const box = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number; arrowLeft: number } | null>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const place = () => {
      const target = anchor.getBoundingClientRect();
      const { offsetWidth: width, offsetHeight: height } = el;
      const center = target.left + target.width / 2;
      const left = Math.max(EDGE, Math.min(center - width / 2, document.documentElement.clientWidth - width - EDGE));
      const top = Math.max(EDGE, target.top - height - GAP);
      setPosition({ left, top, arrowLeft: center - left });
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(el);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    const onScroll = (e: Event) => {
      if (el.contains(e.target as Node)) return;
      if (closeOnScroll) close.current();
      else place();
    };
    window.addEventListener('scroll', onScroll, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
      window.removeEventListener('scroll', onScroll, true);
    };
  }, [anchor, closeOnScroll]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!box.current?.contains(target) && !anchor.contains(target)) close.current();
    };
    // 뷰어를 닫는 Esc보다 먼저 받는다
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.isComposing) return;
      e.stopPropagation();
      close.current();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [anchor]);

  return createPortal(
    <div
      ref={box}
      className={`fixed z-[60] ${className}`}
      style={position ? { left: position.left, top: position.top } : { left: 0, top: 0, visibility: 'hidden' }}
      {...rest}
    >
      {children}
      {arrow && position && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 w-2.5 h-2.5 -translate-x-1/2 rotate-45 bg-inherit"
          style={{ left: position.arrowLeft }}
        />
      )}
    </div>,
    anchor.closest('[role=dialog]') ?? document.body
  );
}
