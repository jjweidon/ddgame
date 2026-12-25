'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { useAuth } from '@/components/AuthProvider';
import ActivityBell from '@/components/album/ActivityBell';
import AlbumCover from '@/components/album/AlbumCover';
import AlbumFormModal from '@/components/album/AlbumFormModal';
import FilmStrip from '@/components/album/FilmStrip';
import { OnThisDay, RandomMemory, useMemories } from '@/components/album/Memories';
import PhotoGlow from '@/components/album/PhotoGlow';
import { Album, api } from '@/components/album/shared';
import { usePauseWhenHidden } from '@/components/album/usePauseWhenHidden';
import { DEFAULT_ALBUM_COLOR } from '@/constants/album';
import { getPlayerDisplayName } from '@/utils/playerNames';

const column = 'relative max-w-5xl mx-auto px-4 sm:px-6';
const shelf = 'grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5';

export default function AlbumListPage() {
  const router = useRouter();
  const { auth, me, openLogin, logout } = useAuth();
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const memories = useMemories(Boolean(me));
  const root = usePauseWhenHidden<HTMLElement>();

  const fetchAlbums = useCallback(async () => {
    const result = await api<{ albums: Album[] }>('/api/album/albums');
    if (result.ok && result.data) {
      setAlbums(result.data.albums);
      setError(null);
    } else if (result.status !== 401) {
      setError(result.error || '앨범을 불러오지 못했습니다.');
    }
  }, []);

  useEffect(() => {
    if (me) fetchAlbums();
    else setAlbums(null);
  }, [me, fetchAlbums]);

  // 서버가 날짜 최신순으로 주므로 순서대로 연도만 끊는다
  const years = useMemo(() => {
    const groups = new Map<string, Album[]>();
    albums?.forEach((album) => {
      const year = album.date.slice(0, 4);
      groups.set(year, [...(groups.get(year) ?? []), album]);
    });
    return [...groups];
  }, [albums]);

  const covers = albums?.flatMap((album) => album.coverUrl ?? []).slice(0, 3) ?? [];

  return (
    <main ref={root} className="relative min-h-screen bg-page py-8">
      {albums && <PhotoGlow urls={covers} color={albums[0]?.color ?? DEFAULT_ALBUM_COLOR} />}
      <div className={`${column} z-20 space-y-6`}>
        <div className="flex items-center justify-between gap-3">
          <div className="album-readable">
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">뚱팸 사진첩</h1>
            <p className="text-sm text-foreground mt-1">우리끼리만 보는 모임·여행 사진</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center h-11 px-4 rounded-lg text-sm text-foreground bg-page hover:bg-surface-hover border border-border"
            >
              홈으로
            </Link>
            {me && <ActivityBell key={me} />}
          </div>
        </div>

        <div className="flex items-center justify-between bg-surface rounded-lg border border-border px-4 py-3 text-sm">
          {me ? (
            <>
              <span className="text-foreground">
                <span className="font-semibold">{getPlayerDisplayName(me)}</span>
                <span className="text-muted">(으)로 접속 중</span>
              </span>
              <button type="button" onClick={logout} className="text-muted hover:text-accent">
                로그아웃
              </button>
            </>
          ) : (
            <>
              <span className="text-muted">{auth ? '사진첩은 로그인해야 볼 수 있어요.' : '확인 중...'}</span>
              {auth && (
                <button
                  type="button"
                  onClick={openLogin}
                  className="px-3 py-1.5 rounded-md bg-accent-gradient text-white font-semibold"
                >
                  로그인
                </button>
              )}
            </>
          )}
        </div>

        {error && <div className="rounded-lg border border-danger text-danger px-4 py-3 text-sm">{error}</div>}

      </div>

      {me && <FilmStrip key={me} />}

      <div className={`${column} mt-6 space-y-8`}>
        {memories.data && <OnThisDay onThisDay={memories.data.onThisDay} />}

        {me && (
          <section className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="album-readable text-xl font-semibold text-foreground">
                앨범 {albums && <span className="font-normal text-base">{albums.length}</span>}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1 h-11 px-4 rounded-lg bg-accent-gradient text-white text-sm font-semibold"
              >
                <Icon name="plus" className="w-4 h-4" />새 앨범
              </button>
            </div>

            {albums === null ? (
              <div className={shelf} aria-label="앨범 불러오는 중">
                {Array.from({ length: 4 }, (_, i) => (
                  <div key={i} className="loading-shimmer aspect-[3/4] rounded-lg" />
                ))}
              </div>
            ) : albums.length === 0 ? (
              <div className="bg-surface rounded-lg border border-border p-8 text-center text-muted">
                <Icon name="photo" className="w-10 h-10 mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-sm">아직 앨범이 없어요. 첫 앨범을 만들어 보세요.</p>
              </div>
            ) : (
              years.map(([year, group]) => (
                <div key={year} className="space-y-3">
                  <h3 className="text-lg font-semibold text-foreground tabular-nums">{year}</h3>
                  <div className={shelf}>
                    {group.map((album) => (
                      <AlbumCover key={album._id} album={album} />
                    ))}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {memories.data?.random && <RandomMemory random={memories.data.random} onDraw={memories.draw} />}
      </div>

      {createOpen && (
        <AlbumFormModal
          onClose={() => setCreateOpen(false)}
          onSaved={(album) => router.push(`/album/${album._id}`)}
        />
      )}
    </main>
  );
}
