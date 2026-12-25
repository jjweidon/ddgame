'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/components/album/shared';

type FilmPhoto = { _id: string; albumId: string; title: string; thumbUrl: string };

const FRAMES_AHEAD = 24; // 넓은 화면에서도 끝이 보이지 않도록 한 벌 뒤에 이어 붙이는 칸 수
const SECONDS_PER_FRAME = 5;
const MIN_LOOP_SECONDS = 60;

// 사진이 천천히 흐르는 35mm 필름 띠. 마우스를 올리거나 누르고 있거나 포커스가 있으면 멈춘다
export default function FilmStrip() {
  const [photos, setPhotos] = useState<FilmPhoto[] | null>(null); // null이면 불러오는 중
  const [holding, setHolding] = useState(false);
  const [manual, setManual] = useState(false); // 키보드로 고르는 동안은 흐름 대신 스크롤로 보여 준다
  const view = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 곁들이는 영역이라 실패하면 띠 없이 둔다
    api<{ photos: FilmPhoto[] }>('/api/album/film').then((result) => {
      setPhotos(result.data?.photos ?? []);
    });
  }, []);

  useEffect(() => {
    if (!holding) return;
    const release = () => setHolding(false);
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    return () => {
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);
    };
  }, [holding]);

  useEffect(() => {
    if (manual) document.activeElement?.scrollIntoView({ inline: 'center', block: 'nearest' });
    else view.current?.scrollTo({ left: 0 });
  }, [manual]);

  if (!photos) {
    // 뒤늦게 나타나 앨범을 밀어내지 않도록 빈 필름으로 자리를 잡아 둔다
    return (
      <div className="album-film-clip" aria-hidden="true">
        <div className="album-film">
          <div className="album-film-blank" />
        </div>
      </div>
    );
  }
  if (photos.length === 0) return null;
  const sets = 1 + Math.ceil(FRAMES_AHEAD / photos.length);

  return (
    <section aria-label="사진 필름" className="album-film-clip">
      <div ref={view} className="album-film" data-manual={manual} data-holding={holding} onPointerDown={() => setHolding(true)}>
        <div
          className="album-film-track"
          style={
            {
              '--film-shift': `${-100 / sets}%`,
              '--film-seconds': `${Math.max(MIN_LOOP_SECONDS, photos.length * SECONDS_PER_FRAME)}s`
            } as React.CSSProperties
          }
          onFocus={(e) => e.target.matches(':focus-visible') && setManual(true)}
          onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setManual(false)}
        >
          {Array.from({ length: sets }, (_, set) => (
            <div key={set} className="flex" aria-hidden={set > 0 || undefined} data-copy={set > 0 || undefined}>
              {photos.map((photo) => (
                <Link
                  key={photo._id}
                  href={`/album/${photo.albumId}?photo=${photo._id}`}
                  tabIndex={set > 0 ? -1 : undefined}
                  draggable={false}
                  aria-label={photo.title || '사진 보기'}
                  className="album-film-frame"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.thumbUrl} alt="" draggable={false} className="w-full h-full object-cover" />
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
