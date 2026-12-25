'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Icon, { IconName } from '@/components/Icon';
import { useAuth } from '@/components/AuthProvider';
import AlbumDeleteModal from '@/components/album/AlbumDeleteModal';
import AlbumFormModal from '@/components/album/AlbumFormModal';
import OverMenu from '@/components/album/OverMenu';
import PhotoGlow from '@/components/album/PhotoGlow';
import PhotoViewer from '@/components/album/PhotoViewer';
import PrintCard from '@/components/album/PrintCard';
import { usePauseWhenHidden } from '@/components/album/usePauseWhenHidden';
import { useReactions } from '@/components/album/useReactions';
import { useUploadQueue } from '@/components/album/useUploadQueue';
import { useViewerPhoto } from '@/components/album/useViewerPhoto';
import { Album, api, formatAlbumDate, Photo, PHOTO_GONE_MESSAGE, photoAlt, playerSubject } from '@/components/album/shared';
import { ALBUM_COLORS } from '@/constants/album';
import { getPlayerDisplayName } from '@/utils/playerNames';

type Sort = 'time' | 'reactions';
type Layout = 'print' | 'grid';

const LAYOUT_KEY = 'album-layout';
const printGrid = 'grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-5';

const sortKey = (photo: Photo) => photo.takenAt ?? photo.createdAt;

/** 중복 제거 + 촬영 시각순 (서버 정렬과 같게) */
const mergePhotos = (current: Photo[], incoming: Photo[]) => {
  const byId = new Map(current.map((p) => [p._id, p]));
  incoming.forEach((p) => byId.set(p._id, p));
  return [...byId.values()].sort((a, b) => sortKey(a).localeCompare(sortKey(b)) || a._id.localeCompare(b._id));
};

export default function AlbumDetailPage() {
  return (
    <Suspense>
      <AlbumDetail />
    </Suspense>
  );
}

function AlbumDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { auth, me, openLogin } = useAuth();
  const [album, setAlbum] = useState<Album | null>(null);
  const [photos, setPhotos] = useState<Photo[] | null>(null); // 시간순, 불러온 만큼
  const [topPhotos, setTopPhotos] = useState<Photo[] | null>(null); // 반응순
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sort, setSort] = useState<Sort>('time');
  const [layout, setLayout] = useState<Layout>('print');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [commentCount, setCommentCount] = useState(0); // 앨범 전체 코멘트 수 (삭제 확인용)
  const root = usePauseWhenHidden<HTMLElement>();
  const fileInput = useRef<HTMLInputElement>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const loadingRef = useRef(false);
  const { photoId: viewerId, open: openViewer, move: moveViewer, close: closeViewer, seedHistory } = useViewerPhoto();

  const handleUploaded = useCallback((photo: Photo) => {
    setPhotos((current) => mergePhotos(current ?? [], [photo]));
    setAlbum(
      (current) =>
        current && {
          ...current,
          photoCount: current.photoCount + 1,
          // 첫 사진은 서버에서 대표 사진이 된다
          ...(!current.coverPhotoId && {
            coverPhotoId: photo._id,
            coverUrl: photo.thumbUrl,
            coverDisplayUrl: photo.displayUrl
          })
        }
    );
  }, []);
  const queue = useUploadQueue(id, handleUploaded);

  const loadAlbum = useCallback(async () => {
    const result = await api<{ album: Album; commentCount: number }>(`/api/album/albums/${id}`);
    if (result.ok && result.data) {
      setAlbum(result.data.album);
      setCommentCount(result.data.commentCount);
    }
    return result;
  }, [id]);

  const loadPage = useCallback(
    async (cursor: string | null) => {
      const url = `/api/album/albums/${id}/photos${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`;
      const result = await api<{ photos: Photo[]; nextCursor: string | null }>(url);
      if (!result.ok || !result.data) {
        if (result.status !== 401) setError(result.error || '사진을 불러오지 못했습니다.');
        return false;
      }
      const data = result.data;
      setPhotos((current) => mergePhotos(cursor ? current ?? [] : [], data.photos));
      setNextCursor(data.nextCursor);
      return true;
    },
    [id]
  );

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingRef.current) return true;
    loadingRef.current = true;
    setLoadingMore(true);
    const ok = await loadPage(nextCursor);
    loadingRef.current = false;
    setLoadingMore(false);
    return ok;
  }, [nextCursor, loadPage]);

  useEffect(() => {
    if (!me) return;
    (async () => {
      const result = await loadAlbum();
      if (!result.ok) return setError(result.error || '앨범을 불러오지 못했습니다.');
      seedHistory();
      loadPage(null);
    })();
  }, [me, loadAlbum, loadPage, seedHistory]);

  useEffect(() => {
    try {
      if (localStorage.getItem(LAYOUT_KEY) === 'grid') setLayout('grid');
    } catch {
      // 저장소를 못 쓰는 브라우저면 기본 보기
    }
  }, []);

  const changeLayout = (next: Layout) => {
    setLayout(next);
    try {
      localStorage.setItem(LAYOUT_KEY, next);
    } catch {
      // 기억하지 못해도 이번 화면에는 적용된다
    }
  };

  const changeSort = async (next: Sort) => {
    if (next === sort) return;
    setSort(next);
    if (next === 'time') return;
    setTopPhotos(null);
    const result = await api<{ photos: Photo[] }>(`/api/album/albums/${id}/photos?sort=reactions`);
    if (result.ok && result.data) return setTopPhotos(result.data.photos);
    setSort('time');
    setError(result.error || '사진을 불러오지 못했습니다.');
  };

  // 맨 아래에 닿으면 다음 페이지
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !nextCursor || loadingMore || sort !== 'time') return;
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && loadMore(), { rootMargin: '400px' });
    observer.observe(el);
    return () => observer.disconnect();
  }, [nextCursor, loadingMore, sort, loadMore]);

  // === 뷰어 ===

  const viewerIdRef = useRef(viewerId);
  viewerIdRef.current = viewerId;
  const inTop = sort === 'reactions' && topPhotos?.some((p) => p._id === viewerId);
  const viewerPhotos = (inTop ? topPhotos : photos) ?? [];
  const viewerPhoto = viewerId ? viewerPhotos.find((p) => p._id === viewerId) : undefined;
  const searching = Boolean(me && album && photos && viewerId && !viewerPhoto);

  // 링크로 들어온 사진이 아직 없으면 나올 때까지 다음 페이지를 부른다
  useEffect(() => {
    if (!searching || loadingMore) return;
    if (!nextCursor) {
      setNotice(PHOTO_GONE_MESSAGE);
      closeViewer();
      return;
    }
    loadMore().then((ok) => {
      if (!ok && viewerIdRef.current === viewerId) closeViewer(); // 실패하면 되풀이하지 않고 앨범을 보여 준다
    });
  }, [searching, loadingMore, nextCursor, viewerId, loadMore, closeViewer]);

  useEffect(() => {
    setViewerError(null);
  }, [viewerId]);

  const updatePhoto = useCallback((photoId: string, change: Partial<Photo>) => {
    const apply = (list: Photo[] | null) =>
      list && list.map((p) => (p._id === photoId ? { ...p, ...change } : p));
    setPhotos(apply);
    setTopPhotos(apply);
  }, []);

  const removePhoto = useCallback(
    (photoId: string) => {
      const without = (list: Photo[] | null) => list && list.filter((p) => p._id !== photoId);
      setPhotos(without);
      setTopPhotos(without);
      loadAlbum(); // 장수와 대표 사진이 바뀐다
    },
    [loadAlbum]
  );

  /** 다른 사람이 그사이 지운 사진 */
  const handleGone = useCallback(
    (photoId: string) => {
      if (viewerIdRef.current === photoId) closeViewer();
      removePhoto(photoId);
      setNotice(PHOTO_GONE_MESSAGE);
    },
    [closeViewer, removePhoto]
  );

  const react = useReactions({ me, onChange: updatePhoto, onError: setViewerError, onGone: handleGone });

  const setDraft = useCallback((photoId: string, text: string) => {
    setDrafts((current) => ({ ...current, [photoId]: text }));
  }, []);

  const handleDeletePhoto = async (photo: Photo) => {
    const attached = [
      photo.commentCount > 0 && `코멘트 ${photo.commentCount}개`,
      photo.reactions.length > 0 && `반응 ${photo.reactions.length}개`
    ].filter(Boolean);
    const warning = attached.length > 0 ? `\n${attached.join('와 ')}도 함께 지워져요.` : '';
    if (!window.confirm(`이 사진을 삭제할까요? 되돌릴 수 없습니다.${warning}`)) return;
    const result = await api(`/api/album/photos/${photo._id}`, { method: 'DELETE' });
    if (result.status === 404) return handleGone(photo._id);
    if (!result.ok) return setViewerError(result.error || '삭제에 실패했습니다.');
    if (viewerIdRef.current === photo._id) {
      const index = viewerPhotos.findIndex((p) => p._id === photo._id);
      const neighbor = viewerPhotos[index + 1] ?? viewerPhotos[index - 1];
      if (neighbor) moveViewer(neighbor._id);
      else closeViewer();
    }
    removePhoto(photo._id);
  };

  const handleSetCover = async (photo: Photo) => {
    const result = await api<{ album: Album }>(`/api/album/albums/${id}/cover`, {
      method: 'PUT',
      body: JSON.stringify({ photoId: photo._id })
    });
    if (!result.ok || !result.data) return setViewerError(result.error || '대표 사진을 바꾸지 못했습니다.');
    setAlbum(result.data.album);
  };

  // === 앨범 ===

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setNotice(queue.enqueue(files));
  };

  const handleDeleteAlbum = async () => {
    // 지워질 양을 정확히 알리려고 다시 센다
    const latest = await loadAlbum();
    if (!latest.ok || !latest.data) return setError(latest.error || '앨범을 불러오지 못했습니다.');
    const target = latest.data.album;
    if (target.photoCount > 0) return setDeleteOpen(true);
    if (!window.confirm(`'${target.title}' 앨범을 삭제할까요?`)) return;
    const result = await api(`/api/album/albums/${target._id}`, { method: 'DELETE' });
    if (result.status === 409) {
      // 그사이 사진이 올라왔다
      await loadAlbum();
      return setDeleteOpen(true);
    }
    if (!result.ok) return setError(result.error || '앨범 삭제에 실패했습니다.');
    router.push('/album');
  };

  const { counts } = queue;
  const isCreator = Boolean(album && me === album.createdBy);
  const shown = sort === 'reactions' ? topPhotos : photos;

  return (
    <main ref={root} className="min-h-screen bg-page pb-28 lg:pb-12">
      {me && album ? (
        <AlbumBanner
          album={album}
          isCreator={isCreator}
          onEdit={() => setEditOpen(true)}
          onDelete={handleDeleteAlbum}
        />
      ) : (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6">
          <Link href="/album" className="inline-flex items-center gap-1 min-h-11 text-sm text-muted hover:text-accent">
            <Icon name="chevronLeft" className="w-4 h-4" />
            사진첩
          </Link>
        </div>
      )}

      <div className="relative">
        {me && album && photos && (
          <PhotoGlow urls={photos.slice(0, 3).map((photo) => photo.thumbUrl)} color={album.color} />
        )}
        <div className="relative max-w-5xl mx-auto px-4 sm:px-6 pt-5 space-y-5">
          {!me && auth && (
            <div className="flex items-center justify-between bg-surface rounded-lg border border-border px-4 py-3 text-sm">
              <span className="text-muted">사진첩은 로그인해야 볼 수 있어요.</span>
              <button
                type="button"
                onClick={openLogin}
                className="h-11 px-4 rounded-lg bg-accent-gradient text-white font-semibold"
              >
                로그인
              </button>
            </div>
          )}

          {error && <div className="rounded-lg border border-danger text-danger px-4 py-3 text-sm">{error}</div>}

          {me && album && (
            <>
              <div className="album-readable w-fit space-y-2 text-sm text-foreground">
                {album.description && <p className="text-base break-words">{album.description}</p>}
                {album.members.length > 0 && (
                  <p className="flex items-center gap-1.5">
                    <Icon name="users" className="w-4 h-4 shrink-0" />
                    {album.members.map(getPlayerDisplayName).join(', ')}
                  </p>
                )}
                <p>{playerSubject(album.createdBy)} 만든 앨범</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="album-readable flex items-center gap-4 max-lg:w-full max-lg:justify-between">
                  <Choice
                    label="사진 정렬"
                    value={sort}
                    onChange={changeSort}
                    options={[
                      { value: 'time', label: '시간순' },
                      { value: 'reactions', label: '반응순' }
                    ]}
                  />
                  <Choice
                    label="보기 방식"
                    value={layout}
                    onChange={changeLayout}
                    options={[
                      { value: 'print', label: '붙여 보기', icon: 'photo' },
                      { value: 'grid', label: '모아 보기', icon: 'layoutGrid' }
                    ]}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="max-lg:fixed max-lg:right-4 max-lg:bottom-[calc(1rem+env(safe-area-inset-bottom))] max-lg:z-30 max-lg:shadow-lg lg:ml-auto inline-flex items-center gap-1.5 h-12 lg:h-11 px-4 rounded-lg bg-accent-gradient text-white text-sm font-semibold"
                >
                  <Icon name="upload" className="w-4 h-4" />
                  사진 올리기
                </button>
                <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={handleFiles} />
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

              {!shown ? (
                <div className={printGrid} aria-label="사진 불러오는 중">
                  {Array.from({ length: 8 }, (_, i) => (
                    <div key={i} className="album-print">
                      <div className="loading-shimmer aspect-square" />
                      <div className="h-11" />
                    </div>
                  ))}
                </div>
              ) : shown.length === 0 ? (
                sort === 'reactions' ? (
                  <p className="py-10 text-center text-sm text-muted">아직 반응이 달린 사진이 없어요.</p>
                ) : (
                  counts.active === 0 && (
                    <button
                      type="button"
                      onClick={() => fileInput.current?.click()}
                      className="w-full bg-surface rounded-lg border border-dashed border-border-strong p-10 text-center text-muted hover:bg-surface-hover"
                    >
                      <Icon name="photo" className="w-10 h-10 mx-auto mb-3" strokeWidth={1.5} />
                      <p className="text-sm">아직 비어 있는 페이지예요. 사진을 붙여 보세요.</p>
                    </button>
                  )
                )
              ) : layout === 'print' ? (
                <div className={printGrid}>
                  {shown.map((photo) => (
                    <PrintCard key={photo._id} photo={photo} onOpen={() => openViewer(photo._id)} />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-1">
                  {shown.map((photo) => (
                    <button
                      key={photo._id}
                      type="button"
                      onClick={() => openViewer(photo._id)}
                      className="aspect-square bg-surface-hover overflow-hidden"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.thumbUrl} alt={photoAlt(photo)} loading="lazy" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
              <div ref={sentinel} />
              {loadingMore && <p className="text-center text-sm text-muted">불러오는 중...</p>}
            </>
          )}
        </div>
      </div>

      {searching && (
        <div role="status" className="fixed inset-0 z-50 grid place-items-center bg-black text-white text-sm">
          사진을 찾는 중...
        </div>
      )}
      {me && album && viewerPhoto && (
        <PhotoViewer
          photos={viewerPhotos}
          photo={viewerPhoto}
          total={inTop ? viewerPhotos.length : Math.max(album.photoCount, viewerPhotos.length)}
          hasMore={!inTop && Boolean(nextCursor) && !loadingMore}
          onLoadMore={loadMore}
          onMove={moveViewer}
          onClose={closeViewer}
          onDelete={handleDeletePhoto}
          onSetCover={isCreator ? handleSetCover : undefined}
          isCover={album.coverPhotoId === viewerPhoto._id}
          error={viewerError}
          me={me}
          draft={drafts[viewerPhoto._id] ?? ''}
          onDraft={setDraft}
          onReact={react}
          onChange={updatePhoto}
          onGone={handleGone}
        />
      )}
      {deleteOpen && album && (
        <AlbumDeleteModal
          album={album}
          commentCount={commentCount}
          onClose={() => setDeleteOpen(false)}
          onDeleted={() => router.push('/album')}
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
    </main>
  );
}

// 대표 사진을 화면 폭으로 깐 앨범 상단. 사진이 없으면 표지 색
function AlbumBanner({
  album,
  isCreator,
  onEdit,
  onDelete
}: {
  album: Album;
  isCreator: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <header
      className="relative z-20 flex min-h-[220px] md:min-h-[300px] text-white"
      style={{ backgroundColor: ALBUM_COLORS[album.color].value }}
    >
      {album.coverDisplayUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={album.coverDisplayUrl} alt="" className="absolute inset-0 w-full h-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/45 to-black/10" />
        </>
      )}
      <div className="relative flex flex-col justify-between gap-3 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4">
        <div className="flex items-center justify-between">
          <Link href="/album" className="album-over" aria-label="사진첩으로">
            <Icon name="chevronLeft" className="w-6 h-6" />
          </Link>
          {isCreator && (
            <OverMenu
              items={[
                { label: '앨범 수정', icon: 'pencil', onSelect: onEdit },
                { label: '앨범 삭제', icon: 'trash', danger: true, onSelect: onDelete }
              ]}
            />
          )}
        </div>
        <div className="min-w-0">
          <h1
            className={`font-bold tracking-tight break-words sm:text-3xl ${
              album.title.length > 24 ? 'text-xl' : 'text-2xl'
            }`}
          >
            {album.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-3 mt-1 text-sm">
            <span className="tabular-nums">
              {formatAlbumDate(album.date)} · {album.photoCount}장
            </span>
            {album.place && (
              <span className="inline-flex items-center gap-1 min-w-0 break-words">
                <Icon name="mapPin" className="w-4 h-4 shrink-0" />
                {album.place}
              </span>
            )}
          </p>
        </div>
      </div>
    </header>
  );
}

// 상자 없는 선택 버튼. 아이콘이 있으면 아이콘만 보이고 글자는 이름표로 쓴다
function Choice<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string; icon?: IconName }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex">
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            aria-label={option.icon && option.label}
            title={option.icon && option.label}
            onClick={() => onChange(option.value)}
            className={`grid place-items-center h-11 min-w-11 -outline-offset-2 rounded-lg ${
              option.icon
                ? selected
                  ? 'text-accent'
                  : 'text-muted hover:text-foreground'
                : `px-1.5 text-sm text-foreground ${selected ? 'font-bold' : 'opacity-80 hover:opacity-100'}`
            }`}
          >
            {option.icon ? <Icon name={option.icon} className="w-6 h-6" /> : option.label}
          </button>
        );
      })}
    </div>
  );
}
