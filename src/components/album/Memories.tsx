'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { ALBUM_COLORS } from '@/constants/album';
import { Album, api, formatAlbumDate, Photo, photoAlt } from '@/components/album/shared';
import { tiltOf } from '@/components/album/PrintCard';

type MemoriesData = {
  onThisDay: Array<{ yearsAgo: number; album: Album }>;
  random: { photo: Photo; album: Pick<Album, '_id' | 'title' | 'date'> } | null;
};

/** 다시 보기: 지난해 이맘때 앨범, 없으면 아무 사진 한 장 */
export function useMemories(enabled: boolean) {
  const [data, setData] = useState<MemoriesData | null>(null);

  const load = useCallback(async (exclude?: string) => {
    const result = await api<MemoriesData>(`/api/album/memories${exclude ? `?exclude=${exclude}` : ''}`);
    // 곁들이는 영역이라 실패하면 조용히 지금 상태를 유지한다
    if (result.ok && result.data) setData(result.data);
  }, []);

  useEffect(() => {
    if (enabled) load();
    else setData(null);
  }, [enabled, load]);

  return { data, draw: load };
}

export function OnThisDay({ onThisDay }: Pick<MemoriesData, 'onThisDay'>) {
  if (onThisDay.length === 0) return null;
  return (
    <section aria-label="그날의 추억" className="flex gap-3 overflow-x-auto snap-x snap-mandatory">
      {onThisDay.map(({ yearsAgo, album }) => (
        <Link
          key={album._id}
          href={`/album/${album._id}`}
          className={`relative snap-start shrink-0 h-52 sm:h-64 overflow-hidden rounded-lg text-white flex items-end -outline-offset-2 ${
            onThisDay.length > 1 ? 'w-[88%] sm:w-[70%]' : 'w-full'
          }`}
          style={{ backgroundColor: ALBUM_COLORS[album.color].value }}
        >
          {album.coverDisplayUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={album.coverDisplayUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          )}
          <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent" />
          <span className="relative min-w-0 p-4">
            <span className="album-hand block text-3xl">{yearsAgo}년 전 이맘때</span>
            <span className="block font-semibold truncate">{album.title}</span>
            <span className="block text-sm tabular-nums">
              {formatAlbumDate(album.date)} · {album.photoCount}장
            </span>
          </span>
        </Link>
      ))}
    </section>
  );
}

export function RandomMemory({
  random,
  onDraw
}: {
  random: NonNullable<MemoriesData['random']>;
  onDraw: (exclude: string) => Promise<void>;
}) {
  const [drawing, setDrawing] = useState(false);
  const { photo, album } = random;
  return (
    <section
      aria-label="추억 한 장"
      className="flex items-center gap-4 sm:gap-6 rounded-lg border border-border bg-surface p-4"
    >
      <Link
        href={`/album/${album._id}?photo=${photo._id}`}
        className="album-print block shrink-0 w-36 sm:w-48 pb-5"
        style={{ '--tilt': `${tiltOf(photo._id)}deg` } as React.CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.thumbUrl} alt={photoAlt(photo)} className="w-full aspect-square object-cover" />
      </Link>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="album-hand text-2xl sm:text-3xl text-foreground break-words">
            {photo.title || '이 사진 기억나요?'}
          </p>
          <p className="text-sm text-muted break-words mt-1">{album.title}</p>
          <p className="text-sm text-muted tabular-nums">{formatAlbumDate(album.date)}</p>
        </div>
        <button
          type="button"
          disabled={drawing}
          onClick={async () => {
            setDrawing(true);
            await onDraw(photo._id);
            setDrawing(false);
          }}
          className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-lg border border-border-strong text-sm text-foreground hover:bg-surface-hover disabled:opacity-50"
        >
          <Icon name="refresh" className="w-4 h-4" />
          다른 사진 뽑기
        </button>
      </div>
    </section>
  );
}
