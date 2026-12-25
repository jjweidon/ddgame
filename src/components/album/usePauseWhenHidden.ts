'use client';

import { useEffect, useRef } from 'react';

/** 탭이 보이지 않으면 배경 빛과 필름을 멈춘다 (album.css의 data-hidden) */
export function usePauseWhenHidden<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const update = () => ref.current?.toggleAttribute('data-hidden', document.hidden);
    update();
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return ref;
}
