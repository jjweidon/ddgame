'use client';

import { useCallback, useState } from 'react';
import Icon from '@/components/Icon';
import type { PlayerCode } from '@/components/LoginModal';
import { PHOTO_TITLE_MAX } from '@/constants/album';
import { api, formatDateTime, isComposingKey, Photo, PhotoComment, playerSubject } from '@/components/album/shared';
import { CommentComposer, CommentList, usePhotoComments } from '@/components/album/PhotoComments';
import Reactions from '@/components/album/Reactions';
import { getPlayerDisplayName } from '@/utils/playerNames';

export type PhotoInfoProps = {
  photo: Photo;
  me: PlayerCode | null;
  draft: string;
  onDraft: (photoId: string, text: string) => void;
  onReact: (photo: Photo, kind: string) => void;
  onChange: (photoId: string, change: Partial<Photo>) => void;
  onGone: (photoId: string) => void;
};

// 사진 아래(데스크톱은 옆) 정보: 제목 → 반응 → 코멘트. 사진이 바뀌면 key로 새로 만든다
export default function PhotoInfo({ photo, me, draft, onDraft, onReact, onChange, onGone }: PhotoInfoProps) {
  const handleCount = useCallback((id: string, commentCount: number) => onChange(id, { commentCount }), [onChange]);
  const { comments, setComments, error, retry } = usePhotoComments(photo._id, { onCount: handleCount, onGone });

  const handlePosted = (photoId: string, comment: PhotoComment, commentCount: number) => {
    setComments((current) => [...(current ?? []).filter((c) => c._id !== comment._id), comment]);
    handleCount(photoId, commentCount);
  };

  return (
    <>
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 space-y-4">
        <div>
          <TitleEditor photo={photo} onChange={onChange} onGone={onGone} />
          <p className="text-xs text-muted">
            {getPlayerDisplayName(photo.uploader)} ·{' '}
            {photo.takenAt ? `${formatDateTime(photo.takenAt)} 촬영` : `${formatDateTime(photo.createdAt)} 업로드`}
          </p>
        </div>
        <Reactions photo={photo} me={me} onReact={onReact} />
        <CommentList
          comments={comments}
          error={error}
          me={me}
          onRetry={retry}
          onUpdated={(comment) =>
            setComments((current) => current && current.map((c) => (c._id === comment._id ? comment : c)))
          }
          onDeleted={(id, commentCount) => {
            setComments((current) => current && current.filter((c) => c._id !== id));
            handleCount(photo._id, commentCount ?? Math.max(0, photo.commentCount - 1));
          }}
        />
      </div>
      <CommentComposer
        photoId={photo._id}
        draft={draft}
        onDraft={onDraft}
        onPosted={handlePosted}
        onGone={onGone}
      />
    </>
  );
}

function TitleEditor({ photo, onChange, onGone }: Pick<PhotoInfoProps, 'photo' | 'onChange' | 'onGone'>) {
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = () => {
    setEditing(null);
    setError(null);
  };

  const handleSave = async () => {
    if (editing === null || saving) return;
    if (editing.trim() === photo.title) return cancel();
    setSaving(true);
    const result = await api<{ photo: Photo }>(`/api/album/photos/${photo._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: editing })
    });
    setSaving(false);
    if (result.status === 404) return onGone(photo._id);
    if (!result.ok || !result.data) return setError(result.error || '제목을 저장하지 못했습니다.');
    const { title, titledBy } = result.data.photo;
    onChange(photo._id, { title, titledBy });
    cancel();
  };

  if (editing === null) {
    return (
      <button
        type="button"
        onClick={() => setEditing(photo.title)}
        className="block w-full min-h-11 text-left"
        aria-label={photo.title ? `제목 고치기: ${photo.title}` : undefined}
      >
        {photo.title ? (
          <>
            <span className="album-hand block text-[28px] leading-tight text-foreground break-words">{photo.title}</span>
            {photo.titledBy && (
              <span className="block text-xs text-muted">{playerSubject(photo.titledBy)} 붙인 제목</span>
            )}
          </>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-sm text-muted">
            <Icon name="pencil" className="w-4 h-4" />
            제목 붙이기
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="pb-1">
      <div className="flex items-center gap-1">
        <input
          value={editing}
          onChange={(e) => setEditing(e.target.value)}
          onKeyDown={(e) => {
            if (isComposingKey(e)) return;
            if (e.key === 'Escape') {
              e.stopPropagation();
              cancel();
            } else if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            }
          }}
          maxLength={PHOTO_TITLE_MAX}
          autoFocus
          enterKeyHint="done"
          aria-label="사진 제목"
          className="flex-1 min-w-0 h-11 rounded-lg border border-border-strong bg-surface-hover px-3 text-base text-foreground"
        />
        <button type="button" onClick={cancel} className="h-11 px-2 text-sm text-muted hover:text-foreground">
          취소
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="h-11 px-2 text-sm font-semibold text-accent disabled:opacity-50"
        >
          저장
        </button>
      </div>
      {error && <p className="text-xs text-danger mt-1">{error}</p>}
    </div>
  );
}
