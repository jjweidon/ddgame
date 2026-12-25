'use client';

import { useEffect, useRef } from 'react';
import Icon from '@/components/Icon';
import type { PlayerCode } from '@/components/LoginModal';
import { formatDateTime, Photo } from '@/components/album/shared';
import { getPlayerDisplayName } from '@/utils/playerNames';

// 사진 크게 보기: 좌우 버튼·키보드 화살표·스와이프로 넘기기
export default function PhotoViewer({
  photos,
  index,
  me,
  onIndexChange,
  onClose,
  onDelete
}: {
  photos: Photo[];
  index: number;
  me: PlayerCode | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onDelete: (photo: Photo) => void;
}) {
  const photo = photos[index];
  const touchStartX = useRef<number | null>(null);
  const hasPrev = index > 0;
  const hasNext = index < photos.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onIndexChange(index - 1);
      if (e.key === 'ArrowRight' && hasNext) onIndexChange(index + 1);
    };
    window.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [index, hasPrev, hasNext, onClose, onIndexChange]);

  // 옆 사진을 미리 받아 둔다
  useEffect(() => {
    [photos[index - 1], photos[index + 1]].forEach((p) => {
      if (p) new Image().src = p.displayUrl;
    });
  }, [photos, index]);

  if (!photo) return null;

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (dx > 50 && hasPrev) onIndexChange(index - 1);
    if (dx < -50 && hasNext) onIndexChange(index + 1);
  };

  const navButton = 'absolute top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/40 text-white hover:bg-black/60 hidden sm:block';

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col" role="dialog" aria-modal="true" aria-label="사진 보기">
      <div className="flex items-center justify-between px-4 py-3 text-white text-sm">
        <span className="tabular-nums text-white/70">
          {index + 1} / {photos.length}
        </span>
        <button type="button" onClick={onClose} className="p-1 hover:text-white/70" aria-label="닫기">
          <Icon name="close" className="w-6 h-6" />
        </button>
      </div>

      <div
        className="relative flex-1 min-h-0 flex items-center justify-center"
        onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
        onTouchEnd={handleTouchEnd}
        onClick={onClose}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={photo._id}
          src={photo.displayUrl}
          alt=""
          className="max-w-full max-h-full object-contain select-none"
          onClick={(e) => e.stopPropagation()}
          draggable={false}
        />
        {hasPrev && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange(index - 1);
            }}
            className={`${navButton} left-3`}
            aria-label="이전 사진"
          >
            <Icon name="chevronLeft" className="w-6 h-6" />
          </button>
        )}
        {hasNext && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onIndexChange(index + 1);
            }}
            className={`${navButton} right-3`}
            aria-label="다음 사진"
          >
            <Icon name="chevronRight" className="w-6 h-6" />
          </button>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-white">
        <div className="min-w-0">
          <p className="font-semibold">{getPlayerDisplayName(photo.uploader)}</p>
          <p className="text-white/60 text-xs">
            {photo.takenAt ? `${formatDateTime(photo.takenAt)} 촬영` : `${formatDateTime(photo.createdAt)} 업로드`}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={photo.downloadUrl}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-white/30 hover:bg-white/10"
          >
            <Icon name="download" className="w-4 h-4" />
            저장
          </a>
          {me === photo.uploader && (
            <button
              type="button"
              onClick={() => onDelete(photo)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-white/30 hover:bg-white/10"
            >
              <Icon name="trash" className="w-4 h-4" />
              삭제
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
