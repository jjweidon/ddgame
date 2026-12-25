'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import LoginModal from '@/components/LoginModal';
import AlbumFormModal from '@/components/album/AlbumFormModal';
import { Album, api, formatAlbumDate, useMemberAuth } from '@/components/album/shared';
import { getPlayerDisplayName } from '@/utils/playerNames';

export default function AlbumListPage() {
  const router = useRouter();
  const { auth, me, refresh, logout, loginOpen, setLoginOpen } = useMemberAuth();
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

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

  return (
    <main className="min-h-screen bg-page py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">뚱팸 사진첩</h1>
            <p className="text-sm text-muted mt-1">우리끼리만 보는 모임·여행 사진</p>
          </div>
          <Link
            href="/"
            className="shrink-0 px-4 py-2 rounded-lg text-sm text-foreground hover:bg-surface-hover border border-border"
          >
            홈으로
          </Link>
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
                  onClick={() => setLoginOpen(true)}
                  className="px-3 py-1.5 rounded-md bg-accent-gradient text-white font-semibold"
                >
                  로그인
                </button>
              )}
            </>
          )}
        </div>

        {error && <div className="rounded-lg border border-danger text-danger px-4 py-3 text-sm">{error}</div>}

        {me && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-foreground">
                앨범 {albums && <span className="text-muted font-normal text-base">{albums.length}</span>}
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-accent-gradient text-white text-sm font-semibold"
              >
                <Icon name="plus" className="w-4 h-4" />새 앨범
              </button>
            </div>

            {albums === null ? (
              <p className="text-sm text-muted">불러오는 중...</p>
            ) : albums.length === 0 ? (
              <div className="bg-surface rounded-lg border border-border p-8 text-center text-muted">
                <Icon name="photo" className="w-10 h-10 mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-sm">아직 앨범이 없어요. 첫 앨범을 만들어 보세요.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {albums.map((album) => (
                  <Link
                    key={album._id}
                    href={`/album/${album._id}`}
                    className="group block bg-surface rounded-lg border border-border overflow-hidden hover:bg-surface-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    <div className="aspect-square bg-surface-hover flex items-center justify-center overflow-hidden">
                      {album.coverUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={album.coverUrl}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      ) : (
                        <Icon name="photo" className="w-8 h-8 text-muted" strokeWidth={1.5} />
                      )}
                    </div>
                    <div className="p-3">
                      <p className="font-semibold text-foreground truncate">{album.title}</p>
                      <p className="text-xs text-muted mt-0.5">
                        {formatAlbumDate(album.date)} · {album.photoCount}장
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {loginOpen && auth && (
        <LoginModal
          players={auth.players}
          onClose={() => setLoginOpen(false)}
          onLoggedIn={() => {
            setLoginOpen(false);
            refresh();
          }}
          onReset={refresh}
        />
      )}
      {createOpen && (
        <AlbumFormModal
          onClose={() => setCreateOpen(false)}
          onSaved={(album) => router.push(`/album/${album._id}`)}
        />
      )}
    </main>
  );
}
