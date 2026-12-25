import { RefObject, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
};

export const useReducedMotion = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false);

/** 매 프레임 0→1 진행률을 넘긴다. 정리 함수를 돌려준다 */
export function animate(duration: number, onFrame: (progress: number) => void, onDone?: () => void) {
  let frame = 0;
  let start = 0;
  const loop = (now: number) => {
    start ||= now;
    const progress = Math.min(1, (now - start) / duration);
    onFrame(progress);
    if (progress < 1) frame = requestAnimationFrame(loop);
    else onDone?.();
  };
  frame = requestAnimationFrame(loop);
  return () => cancelAnimationFrame(frame);
}

export const easeOut = (t: number) => 1 - (1 - t) ** 3;

/** 캔버스를 표시 크기와 화면 배율에 맞추고, CSS 픽셀 단위로 그릴 수 있게 한다 */
export function prepareCanvas(canvas: HTMLCanvasElement) {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const context = canvas.getContext('2d')!;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  return { context, width, height };
}

/** 누르고 있는 동안 일정 간격으로 1씩 오르고, 떼면 멈춘다 */
export function useHoldCounter(max: number, onStep: (count: number) => void) {
  const [count, setCount] = useState(0);
  const [holding, setHolding] = useState(false);
  const countRef = useRef(0);
  const stepRef = useRef(onStep);
  useEffect(() => {
    stepRef.current = onStep;
  });

  // 누르는 순간 바로 하나 올리고, 계속 누르고 있으면 이어서 올린다. 톡톡 쳐도 하나씩 오른다
  const bump = useCallback(() => {
    if (countRef.current >= max) return;
    countRef.current += 1;
    setCount(countRef.current);
    stepRef.current(countRef.current);
  }, [max]);

  useEffect(() => {
    if (!holding || count >= max) return;
    const timer = window.setTimeout(bump, 260);
    return () => window.clearTimeout(timer);
  }, [holding, count, max, bump]);

  const press = useCallback(() => {
    bump();
    setHolding(true);
  }, [bump]);
  const release = useCallback(() => setHolding(false), []);
  useEffect(() => {
    window.addEventListener('blur', release);
    return () => window.removeEventListener('blur', release);
  }, [release]);

  return {
    count,
    holding: holding && count < max,
    finish: () => {
      countRef.current = max;
      setCount(max);
    },
    handlers: {
      onPointerDown: (event: React.PointerEvent) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        press();
      },
      onPointerUp: release,
      onPointerCancel: release,
      onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
      onKeyDown: (event: React.KeyboardEvent) => {
        if ((event.key !== ' ' && event.key !== 'Enter') || event.repeat) return;
        event.preventDefault();
        press();
      },
      onKeyUp: release,
      onBlur: release
    }
  };
}

/** 포인터 위치를 CSS 변수(--rx, --ry, --mx, --my)로 넘겨 카드를 기울인다 */
export function useTilt(ref: RefObject<HTMLElement | null>, enabled: boolean) {
  const apply = useCallback(
    (x: number, y: number) => {
      const element = ref.current;
      if (!element || !enabled) return;
      element.style.setProperty('--ry', `${(x - 0.5) * 24}deg`);
      element.style.setProperty('--rx', `${(0.5 - y) * 24}deg`);
      element.style.setProperty('--mx', `${x * 100}%`);
      element.style.setProperty('--my', `${y * 100}%`);
    },
    [ref, enabled]
  );

  useEffect(() => {
    if (!enabled) return;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    const onOrientation = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      apply(clamp(0.5 + event.gamma / 50), clamp(0.5 + (event.beta - 45) / 50));
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, [apply, enabled]);

  return {
    onPointerMove: (event: React.PointerEvent<HTMLElement>) => {
      const box = event.currentTarget.getBoundingClientRect();
      apply((event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    },
    onPointerLeave: () => apply(0.5, 0.5)
  };
}
