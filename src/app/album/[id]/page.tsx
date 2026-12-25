'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import LoginModal from '@/components/LoginModal';
import AlbumFormModal from '@/components/album/AlbumFormModal';
import PhotoViewer from '@/components/album/PhotoViewer';
import { useUploadQueue } from '@/components/album/useUploadQueue';
import { Album, api, formatAlbumDate, Photo, useMemberAuth } from '@/components/album/shared';
import { getPlayerDisplayName } from '@/utils/playerNames';

const sortKey = (photo: Photo) => photo.takenAt ?? photo.createdAt;

/** 중복 제거 + 촬영 시각순 (서버 정렬과 같게) */
const mergePhotos = (current: Photo[], incoming: Photo[]) => {
  const byId = new Map(current.map((p) => [p._id, p]));
  incoming.forEach((p) => byId.set(p._id, p));
  return [...byId.values()].sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a._id.localeCompare(b._id));
};

export default function AlbumDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { auth, me, refresh, loginOpen, setLoginOpen } = useMemberAuth();
  const [album, setAlbum] = useState<Album | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);

  const handleUploaded = useCallback((photo: Photo) => {
    setPhotos((current) => mergePhotos(current, [photo]));
    setAlbum((current) => (current ? { ...current, photoCount: current.photoCount + 1 } : current));
  }, []);
  const queue = useUploadQueue(id, handleUploaded);

  const loadPage = useCallback(
    async (cursor: string | null) => {
      const url = `/api/album/albums/${id}/photos${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`;
      const result = await api<{ photos: Photo[]; nextCursor: string | null }>(url);
      if (!result.ok || !result.data) {
        if (result.status !== 401) setError(result.error || '사진을 불러오지 못했습니다.');
        return;
      }
      const data = result.data;
      setPhotos((current) => mergePhotos(cursor ? current : [], data.photos));
      setNextCursor(data.nextCursor);
    },
    [id]
  );

  useEffect(() => {
    if (!me) return;
    (async () => {
      const result = await api<{ album: Album }>(`/api/album/albums/${id}`);
      if (!result.ok || !result.data) return setError(result.error || '앨범을 불러오지 못했습니다.');
      setAlbum(result.data.album);
      loadPage(null);
    })();
  }, [me, id, loadPage]);

  // 맨 아래에 닿으면 다음 페이지
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !nextCursor) return;
    const observer = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || loadingMore) return;
      setLoadingMore(true);
      await loadPage(nextCursor);
      setLoadingMore(false);
    }, { rootMargin: '400px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [nextCursor, loadingMore, loadPage]);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setNotice(queue.enqueue(files));
  };

  const handleDeletePhoto = async (photo: Photo) => {
    if (!window.confirm('이 사진을 삭제할까요? 되돌릴 수 없습니다.')) return;
    const result = await api(`/api/album/photos/${photo._id}`, { method: 'DELETE' });
    if (!result.ok) return setError(result.error || '삭제에 실패했습니다.');
    const remaining = photos.filter((p) => p._id !== photo._id);
    setPhotos(remaining);
    setAlbum((current) => (current ? { ...current, photoCount: Math.max(0, current.photoCount - 1) } : current));
    if (remaining.length === 0) setViewerIndex(null);
    else setViewerIndex((i) => (i === null ? null : Math.min(i, remaining.length - 1)));
  };

  const handleDeleteAlbum = async () => {
    if (!album || !window.confirm(`'${album.title}' 앨범을 삭제할까요?`)) return;
    const result = await api(`/api/album/albums/${album._id}`, { method: 'DELETE' });
    if (!result.ok) return setError(result.error || '앨범 삭제에 실패했습니다.');
    router.push('/album');
  };

  const { counts } = queue;
  const isCreator = Boolean(album && me === album.createdBy);

  return (
    <main className="min-h-screen bg-page py-8 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-5">
        <Link href="/album" className="inline-flex items-center gap-1 text-sm text-muted hover:text-accent">
          <Icon name="chevronLeft" className="w-4 h-4" />
          사진첩
        </Link>

        {!me && auth && (
          <div className="flex items-center justify-between bg-surface rounded-lg border border-border px-4 py-3 text-sm">
            <span className="text-muted">사진첩은 로그인해야 볼 수 있어요.</span>
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="px-3 py-1.5 rounded-md bg-accent-gradient text-white font-semibold"
            >
              로그인
            </button>
          </div>
        )}

        {error && <div className="rounded-lg border border-danger text-danger px-4 py-3 text-sm">{error}</div>}

        {album && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight break-words">{album.title}</h1>
                <p className="text-sm text-muted mt-1">
                  {formatAlbumDate(album.date)} · {album.photoCount}장 · {getPlayerDisplayName(album.createdBy)}이(가) 만듦
                </p>
                {album.description && <p className="text-sm text-foreground mt-2">{album.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                {isCreator && (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="p-2 rounded-lg border border-border text-muted hover:text-foreground hover:bg-surface-hover"
                      aria-label="앨범 수정"
                    >
                      <Icon name="pencil" className="w-4 h-4" />
                    </button>
                    {album.photoCount === 0 && (
                      <button
                        type="button"
                        onClick={handleDeleteAlbum}
                        className="p-2 rounded-lg border border-border text-muted hover:text-danger hover:bg-surface-hover"
                        aria-label="앨범 삭제"
                      >
                        <Icon name="trash" className="w-4 h-4" />
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-accent-gradient text-white text-sm font-semibold"
                >
                  <Icon name="upload" className="w-4 h-4" />
                  사진 올리기
                </button>
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
              </div>
            </div>

            {(counts.total > 0 || notice) && (
              <div className="bg-surface rounded-lg border border-border px-4 py-3 text-sm space-y-2">
                {counts.total > 0 && (
                  <>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-foreground">
                        {counts.active > 0 ? '올리는 중' : '업로드 끝'}{' '}
                        <span className="font-semibold tabular-nums">
                          {counts.done}/{counts.total}
                        </span>
                        {counts.failed > 0 && <span className="text-danger"> · 실패 {counts.failed}</span>}
                      </span>
                      <span className="flex items-center gap-3">
                        {counts.failed > 0 && counts.active === 0 && (
                          <button type="button" onClick={queue.retryFailed} className="text-accent font-semibold">
                            실패한 사진 다시 올리기
                          </button>
                        )}
                        {counts.active === 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              queue.clear();
                              setNotice(null);
                            }}
                            className="text-muted hover:text-foreground"
                          >
                            닫기
                          </button>
                        )}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-surface-hover overflow-hidden">
                      <div
                        className="h-full bg-accent transition-all"
                        style={{ width: `${(counts.done / counts.total) * 100}%` }}
                      />
                    </div>
                    {counts.failed > 0 && (
                      <p className="text-xs text-danger">
                        {queue.items.find((item) => item.status === 'error')?.error}
                      </p>
                    )}
                  </>
                )}
                {notice && <p className="text-xs text-muted">{notice}</p>}
              </div>
            )}

            {photos.length === 0 && counts.total === 0 ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="w-full bg-surface rounded-lg border border-dashed border-border-strong p-10 text-center text-muted hover:bg-surface-hover"
              >
                <Icon name="photo" className="w-10 h-10 mx-auto mb-3" strokeWidth={1.5} />
                <p className="text-sm">아직 사진이 없어요. 눌러서 사진을 올려 보세요.</p>
              </button>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1">
                {photos.map((photo, index) => (
                  <button
                    key={photo._id}
                    type="button"
                    onClick={() => setViewerIndex(index)}
                    className="aspect-square bg-surface-hover overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={photo.thumbUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
            <div ref={sentinel} />
            {loadingMore && <p className="text-center text-sm text-muted">불러오는 중...</p>}
          </>
        )}
      </div>

      {viewerIndex !== null && (
        <PhotoViewer
          photos={photos}
          index={viewerIndex}
          me={me}
          onIndexChange={setViewerIndex}
          onClose={() => setViewerIndex(null)}
          onDelete={handleDeletePhoto}
        />
      )}
      {editOpen && album && (
        <AlbumFormModal
          album={album}
          onClose={() => setEditOpen(false)}
          onSaved={(saved) => {
            setAlbum(saved);
            setEditOpen(false);
          }}
        />
      )}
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
    </main>
  );
}
