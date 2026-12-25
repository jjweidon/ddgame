'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import type { PlayerCode } from '@/components/LoginModal';
import { PHOTO_REACTIONS, ReactionKind } from '@/constants/album';
import { api, formatRelativeTime, playerSubject } from '@/components/album/shared';

type ActivityItem = {
  type: 'photos' | 'comment' | 'reaction';
  id: string;
  player: PlayerCode;
  albumId: string;
  photoId: string;
  albumTitle: string;
  photoTitle: string;
  thumbUrl: string;
  at: string;
  unread: boolean;
  count?: number;
  content?: string;
  kind?: ReactionKind;
};
type Activity = { items: ActivityItem[]; unreadCount: number };

const describe = (item: ActivityItem) => {
  const who = playerSubject(item.player);
  if (item.type === 'photos') return `${who} '${item.albumTitle}'에 사진 ${item.count}장을 올렸어요`;
  const photo = `'${item.photoTitle || item.albumTitle}' 사진에`;
  if (item.type === 'comment') return `${who} ${photo} 코멘트를 남겼어요`;
  const label = PHOTO_REACTIONS.find((r) => r.kind === item.kind)?.label;
  return `${who} ${photo} '${label}' 도장을 찍었어요`;
};

// 새 소식 종 버튼과 목록. 목록을 열면 받은 데까지 읽음 처리한다
export default function ActivityBell() {
  const [activity, setActivity] = useState<Activity | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    const result = await api<Activity>('/api/album/activity');
    if (!result.ok || !result.data) {
      setError(result.error || '새 소식을 불러오지 못했습니다.');
      return null;
    }
    setError(null);
    setActivity(result.data);
    return result.data;
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const handleToggle = async () => {
    if (open) return setOpen(false);
    setOpen(true);
    const latest = await load();
    if (!latest || latest.unreadCount === 0) return;
    const result = await api('/api/album/activity/seen', {
      method: 'POST',
      body: JSON.stringify({ until: latest.items[0].at })
    });
    if (result.ok) setActivity((current) => current && { ...current, unreadCount: 0 });
  };

  const unread = activity?.unreadCount ?? 0;

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        onClick={handleToggle}
        aria-expanded={open}
        aria-label={unread > 0 ? `새 소식, 안 읽음 ${unread > 9 ? '9개 초과' : `${unread}개`}` : '새 소식'}
        className="relative grid place-items-center w-11 h-11 rounded-lg border border-border bg-page text-foreground hover:bg-surface-hover"
      >
        <Icon name="bell" className="w-5 h-5" />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 grid place-items-center rounded-full bg-[#b3261e] text-white text-xs font-semibold tabular-nums">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 z-40 w-[min(360px,calc(100vw-2rem))] max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-surface shadow-lg">
          <h2 className="px-4 pt-3 pb-2 font-semibold text-foreground">새 소식</h2>
          {error ? (
            <p className="px-4 pb-4 text-sm text-danger">{error}</p>
          ) : !activity ? (
            <p className="px-4 pb-4 text-sm text-muted">불러오는 중...</p>
          ) : activity.items.length === 0 ? (
            <p className="px-4 pb-4 text-sm text-muted">최근 30일 동안 새 소식이 없어요.</p>
          ) : (
            <ul>
              {activity.items.map((item) => (
                <li key={item.id}>
                  <Link
                    href={`/album/${item.albumId}${item.type === 'photos' ? '' : `?photo=${item.photoId}`}`}
                    className="flex items-start gap-3 px-4 py-2.5 hover:bg-surface-hover"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.thumbUrl} alt="" loading="lazy" className="w-11 h-11 shrink-0 object-cover" />
                    <span className="flex-1 min-w-0 text-sm">
                      <span className="block text-foreground break-words">{describe(item)}</span>
                      {item.content && <span className="block text-muted truncate">{item.content}</span>}
                      <span className="block text-xs text-muted mt-0.5">{formatRelativeTime(item.at)}</span>
                    </span>
                    {item.unread && (
                      <span role="img" aria-label="안 읽음" className="mt-1.5 w-2 h-2 shrink-0 rounded-full bg-accent" />
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
