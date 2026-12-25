'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import { ALBUM_DESCRIPTION_MAX, ALBUM_TITLE_MAX } from '@/constants/album';
import { Album, api, getKstToday } from '@/components/album/shared';

// 앨범 만들기·수정
export default function AlbumFormModal({
  album,
  onClose,
  onSaved
}: {
  album?: Album;
  onClose: () => void;
  onSaved: (album: Album) => void;
}) {
  const [title, setTitle] = useState(album?.title ?? '');
  const [date, setDate] = useState(album?.date ?? getKstToday());
  const [description, setDescription] = useState(album?.description ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('앨범 제목을 입력하세요.');
    setSaving(true);
    setError(null);
    const result = await api<{ album: Album }>(album ? `/api/album/albums/${album._id}` : '/api/album/albums', {
      method: album ? 'PATCH' : 'POST',
      body: JSON.stringify({ title, date, description })
    });
    setSaving(false);
    if (!result.ok || !result.data) return setError(result.error || '저장에 실패했습니다.');
    onSaved(result.data.album);
  };

  const inputClass =
    'w-full rounded-lg border border-border bg-page px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-focus';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-surface rounded-lg border border-border p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">{album ? '앨범 수정' : '새 앨범'}</h2>
          <button type="button" onClick={onClose} className="text-muted hover:text-foreground" aria-label="닫기">
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-sm text-muted">제목</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={ALBUM_TITLE_MAX}
            placeholder="예: 2026 제주 여행"
            autoFocus
            className={inputClass}
          />
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-muted">모임 날짜</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </label>
        <label className="block space-y-1">
          <span className="text-sm text-muted">한 줄 설명 (선택)</span>
          <input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={ALBUM_DESCRIPTION_MAX}
            className={inputClass}
          />
        </label>

        {error && <p className="text-sm text-danger">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-accent-gradient text-white font-semibold py-2.5 rounded-lg disabled:opacity-50"
        >
          {saving ? '저장 중...' : album ? '저장' : '만들기'}
        </button>
      </form>
    </div>
  );
}
