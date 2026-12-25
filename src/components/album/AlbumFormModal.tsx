'use client';

import { useState } from 'react';
import Icon from '@/components/Icon';
import {
  ALBUM_COLOR_KEYS,
  ALBUM_COLORS,
  ALBUM_DESCRIPTION_MAX,
  ALBUM_PLACE_MAX,
  ALBUM_TITLE_MAX,
  DEFAULT_ALBUM_COLOR
} from '@/constants/album';
import type { PlayerCode } from '@/components/LoginModal';
import { Album, api, getKstToday } from '@/components/album/shared';
import { playerDisplayNames } from '@/utils/playerNames';

const PLAYERS = Object.keys(playerDisplayNames) as PlayerCode[];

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
  const hasDescription = Boolean(album?.description); // 설명은 새로 받지 않고, 있던 것만 고치거나 지울 수 있다
  const [color, setColor] = useState(album?.color ?? DEFAULT_ALBUM_COLOR);
  const [place, setPlace] = useState(album?.place ?? '');
  const [members, setMembers] = useState<PlayerCode[]>(album?.members ?? []);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('앨범 제목을 입력하세요.');
    setSaving(true);
    setError(null);
    const result = await api<{ album: Album }>(album ? `/api/album/albums/${album._id}` : '/api/album/albums', {
      method: album ? 'PATCH' : 'POST',
      body: JSON.stringify({ title, date, color, place, members, ...(hasDescription && { description }) })
    });
    setSaving(false);
    if (!result.ok || !result.data) return setError(result.error || '저장에 실패했습니다.');
    onSaved(result.data.album);
  };

  const inputClass =
    'w-full rounded-lg border border-border bg-page px-3 py-2 text-foreground';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 px-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm bg-surface rounded-lg border border-border p-5 space-y-4 max-h-[calc(100dvh-2rem)] overflow-y-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">{album ? '앨범 수정' : '새 앨범'}</h2>
          <button type="button" onClick={onClose} className="text-muted hover:text-foreground" aria-label="닫기">
            <Icon name="close" className="w-5 h-5" />
          </button>
        </div>

        <label className="block">
          <span className="block mb-1.5 text-sm text-muted">제목</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={ALBUM_TITLE_MAX}
            autoFocus
            className={inputClass}
          />
        </label>
        <label className="block">
          <span className="block mb-1.5 text-sm text-muted">모임 날짜</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className={inputClass} />
        </label>
        {hasDescription && (
          <label className="block">
            <span className="block mb-1.5 text-sm text-muted">설명</span>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={ALBUM_DESCRIPTION_MAX}
              className={inputClass}
            />
          </label>
        )}
        <label className="block">
          <span className="block mb-1.5 text-sm text-muted">장소 (선택)</span>
          <input
            value={place}
            onChange={(e) => setPlace(e.target.value)}
            maxLength={ALBUM_PLACE_MAX}
            className={inputClass}
          />
        </label>
        <fieldset>
          <legend className="mb-1.5 text-sm text-muted">함께한 사람 (선택)</legend>
          <div className="grid grid-cols-5 gap-1.5">
            {PLAYERS.map((player) => {
              const checked = members.includes(player);
              return (
                <button
                  key={player}
                  type="button"
                  aria-pressed={checked}
                  onClick={() => setMembers(checked ? members.filter((m) => m !== player) : [...members, player])}
                  className={`min-h-11 rounded-lg border text-sm ${
                    checked
                      ? 'border-accent text-accent font-semibold bg-surface-hover'
                      : 'border-border text-foreground hover:bg-surface-hover'
                  }`}
                >
                  {playerDisplayNames[player]}
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1.5 text-sm text-muted">표지 색</legend>
          <div className="flex justify-between">
            {ALBUM_COLOR_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={color === key}
                aria-label={ALBUM_COLORS[key].label}
                onClick={() => setColor(key)}
                className={`grid place-items-center w-11 h-11 rounded-md text-white ${
                  color === key ? 'ring-2 ring-focus ring-offset-2 ring-offset-surface' : ''
                }`}
                style={{ backgroundColor: ALBUM_COLORS[key].value }}
              >
                {color === key && <Icon name="check" className="w-5 h-5" />}
              </button>
            ))}
          </div>
        </fieldset>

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
