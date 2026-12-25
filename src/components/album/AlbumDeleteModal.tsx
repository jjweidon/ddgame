'use client';

import { useEffect, useState } from 'react';
import Icon from '@/components/Icon';
import { Album, api } from '@/components/album/shared';

// 사진이 있는 앨범 삭제 확인. 남이 올린 사진까지 지워지므로 제목을 입력해야 지울 수 있다
export default function AlbumDeleteModal({
  album,
  commentCount,
  onClose,
  onDeleted
}: {
  album: Album;
  commentCount: number;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [title, setTitle] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const matches = title.trim() === album.title;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !e.isComposing && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matches || deleting) return;
    setDeleting(true);
    const result = await api(`/api/album/albums/${album._id}`, {
      method: 'DELETE',
      body: JSON.stringify({ confirmTitle: title })
    });
    if (result.ok || result.status === 404) return onDeleted();
    setDeleting(false);
    setError(result.error || '앨범 삭제에 실패했습니다.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
      <form
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="album-delete-title"
        aria-describedby="album-delete-description"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-surface rounded-lg border border-border p-5 space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 id="album-delete-title" className="text-lg font-semibold text-foreground">
            앨범 삭제
          </h2>
          <button type="button" onClick={onClose} className="text-muted hover:text-foreground" aria-label="닫기">
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>
        <p id="album-delete-description" className="text-sm text-foreground">
          사진 {album.photoCount}장{commentCount > 0 && `과 코멘트 ${commentCount}개`}
          {commentCount > 0 ? '가' : '이'} 모두 지워져요. 되돌릴 수 없어요.
        </p>
        <label className="block">
          <span className="block mb-1.5 text-sm text-muted">
            지우려면 앨범 제목 <b className="text-foreground break-words">{album.title}</b> 을 입력하세요.
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            autoComplete="off"
            className="w-full rounded-lg border border-border bg-page px-3 py-2 text-foreground"
          />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={!matches || deleting}
          className="w-full rounded-lg bg-[#b3261e] py-2.5 font-semibold text-white disabled:opacity-40"
        >
          {deleting ? '삭제 중...' : '앨범 삭제'}
        </button>
      </form>
    </div>
  );
}
