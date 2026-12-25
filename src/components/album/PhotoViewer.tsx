'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Photo, photoAlt } from '@/components/album/shared';
import PhotoInfo, { PhotoInfoProps } from '@/components/album/PhotoInfo';

const SWIPE_MIN_PX = 50;
const LOAD_AHEAD = 3; // 불러온 목록의 끝에서 이만큼 남으면 다음 페이지를 부른다

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** 키보드가 올라오면 남은 화면에 맞춘다. 사진을 손가락으로 확대한 동안은 건드리지 않는다 */
function useVisibleArea() {
  const [area, setArea] = useState<{ height: number; top: number } | null>(null);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const keyboardOpen = viewport.scale < 1.01 && window.innerHeight - viewport.height > 100;
      setArea(keyboardOpen ? { height: viewport.height, top: viewport.offsetTop } : null);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return area;
}

// 사진 크게 보기: 좌우 버튼·키보드 화살표·스와이프로 넘기고, 아래(데스크톱은 옆)에 이야기를 쌓는다
export default function PhotoViewer({
  photos,
  photo,
  total,
  hasMore,
  onLoadMore,
  onMove,
  onClose,
  onDelete,
  onSetCover,
  isCover,
  error,
  ...info
}: {
  photos: Photo[];
  total: number;
  hasMore: boolean;
  onLoadMore: () => void;
  onMove: (photoId: string) => void;
  onClose: () => void;
  onDelete: (photo: Photo) => void;
  onSetCover?: (photo: Photo) => void; // 앨범을 만든 사람만
  isCover: boolean;
  error: string | null;
} & PhotoInfoProps) {
  const { me } = info;
  const index = photos.findIndex((p) => p._id === photo._id);
  const prev = photos[index - 1];
  const next = photos[index + 1];
  const [infoOpen, setInfoOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const area = useVisibleArea();

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
      opener?.focus?.({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if (e.key === 'Tab') return keepFocusInside(e, dialog.current);
      if (isEditable(e.target)) return; // 입력칸의 화살표는 커서 이동, Esc는 입력 취소
      if (e.key === 'Escape') return menuOpen ? setMenuOpen(false) : onClose();
      if (e.key === 'ArrowLeft' && prev) onMove(prev._id);
      if (e.key === 'ArrowRight' && next) onMove(next._id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [prev, next, menuOpen, onClose, onMove]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [menuOpen]);

  useEffect(() => {
    setMenuOpen(false);
  }, [photo._id]);

  // 옆 사진을 미리 받아 둔다
  useEffect(() => {
    [prev?.displayUrl, next?.displayUrl].forEach((url) => {
      if (url) new Image().src = url;
    });
  }, [prev?.displayUrl, next?.displayUrl]);

  useEffect(() => {
    if (hasMore && index >= photos.length - LOAD_AHEAD) onLoadMore();
  }, [hasMore, index, photos.length, onLoadMore]);

  const handleTouchStart = (e: React.TouchEvent) => {
    swiped.current = false;
    const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
    touchStart.current = e.touches.length === 1 && !zoomed ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = touchStart.current;
    touchStart.current = null;
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) < SWIPE_MIN_PX || Math.abs(dx) <= Math.abs(dy)) return;
    swiped.current = true;
    const target = dx > 0 ? prev : next;
    if (target) onMove(target._id);
  };

  const menuItem =
    'flex items-center gap-2 w-full min-h-11 px-4 text-sm text-left text-foreground hover:bg-surface-hover disabled:text-muted disabled:hover:bg-transparent';

  return (
    <div
      ref={dialog}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="사진 보기"
      className="album-dark fixed inset-x-0 top-0 z-50 h-[100dvh] overflow-hidden bg-black outline-none flex flex-col lg:flex-row"
      style={area ? { height: area.height, top: area.top } : undefined}
    >
      {/* 이미 받은 썸네일을 흐리게 깔아 배경으로 쓴다 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={photo.thumbUrl}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover scale-125 blur-[40px] brightness-[.35] pointer-events-none"
      />

      <div
        className={`relative min-h-0 min-w-0 touch-pan-y touch-pinch-zoom lg:h-full lg:flex-1 ${
          infoOpen ? 'h-[55%] shrink-0' : 'flex-1'
        }`}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onClick={() => {
          if (!swiped.current) setInfoOpen((open) => !open);
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo._id}
          src={photo.displayUrl}
          alt={photoAlt(photo)}
          className="absolute inset-0 w-full h-full object-contain select-none"
          draggable={false}
        />

        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-3 pt-[calc(0.75rem+env(safe-area-inset-top))] pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-black/45 text-white text-sm tabular-nums">
            {index + 1} / {total}
          </span>
          <div className="flex gap-2 pointer-events-auto" onClick={(e) => e.stopPropagation()}>
            <div ref={menu} className="relative">
              <button
                type="button"
                className="album-over"
                aria-label="더보기"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <Icon name="dots" className="w-6 h-6" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-2 w-48 py-1 rounded-lg border border-border bg-surface shadow-lg z-10">
                  <a href={photo.downloadUrl} className={menuItem} onClick={() => setMenuOpen(false)}>
                    <Icon name="download" className="w-4 h-4" />
                    저장
                  </a>
                  {onSetCover && (
                    <button
                      type="button"
                      disabled={isCover}
                      className={menuItem}
                      onClick={() => {
                        setMenuOpen(false);
                        onSetCover(photo);
                      }}
                    >
                      <Icon name="photo" className="w-4 h-4" />
                      {isCover ? '지금 대표 사진이에요' : '대표 사진으로'}
                    </button>
                  )}
                  {me === photo.uploader && (
                    <button
                      type="button"
                      className={`${menuItem} text-danger`}
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(photo);
                      }}
                    >
                      <Icon name="trash" className="w-4 h-4" />
                      삭제
                    </button>
                  )}
                </div>
              )}
            </div>
            <button type="button" className="album-over" aria-label="닫기" onClick={onClose}>
              <Icon name="close" className="w-6 h-6" />
            </button>
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="absolute inset-x-3 bottom-3 mx-auto w-fit max-w-[calc(100%-1.5rem)] px-3 py-2 rounded-lg bg-black/75 text-white text-sm"
          >
            {error}
          </p>
        )}

        {[
          { target: prev, label: '이전 사진', icon: 'chevronLeft' as const, side: 'left-3' },
          { target: next, label: '다음 사진', icon: 'chevronRight' as const, side: 'right-3' }
        ].map(
          ({ target, label, icon, side }) =>
            target && (
              <button
                key={label}
                type="button"
                aria-label={label}
                onClick={(e) => {
                  e.stopPropagation();
                  onMove(target._id);
                }}
                className={`absolute top-1/2 -translate-y-1/2 ${side} max-sm:hidden album-over`}
              >
                <Icon name={icon} className="w-6 h-6" />
              </button>
            )
        )}
      </div>

      <div
        className={`relative min-h-0 bg-page/90 lg:flex-none lg:w-[360px] lg:h-full ${
          infoOpen ? 'flex flex-1 flex-col' : 'hidden'
        }`}
      >
        <PhotoInfo key={photo._id} photo={photo} {...info} />
      </div>
    </div>
  );
}

function keepFocusInside(e: KeyboardEvent, root: HTMLElement | null) {
  if (!root) return;
  const focusable = [...root.querySelectorAll<HTMLElement>('button, a[href], input, textarea')].filter(
    (el) => !el.hasAttribute('disabled') && el.offsetParent !== null
  );
  const first = focusable[0];
  const last = focusable.at(-1);
  const active = document.activeElement;
  if (!first || !last || !root.contains(active)) return;
  if (e.shiftKey && (active === first || active === root)) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && active === last) {
    e.preventDefault();
    first.focus();
  }
}
