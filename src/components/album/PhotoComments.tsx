'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import type { PlayerCode } from '@/components/LoginModal';
import { PHOTO_COMMENT_MAX } from '@/constants/album';
import { api, formatRelativeTime, isComposingKey, PhotoComment } from '@/components/album/shared';
import { getPlayerDisplayName } from '@/utils/playerNames';

const FETCH_DELAY_MS = 150; // 사진을 빠르게 넘길 때는 지나친 사진의 코멘트를 받지 않는다

/** 마우스를 쓰는 기기에서만 Enter로 등록한다. 휴대폰 Enter는 줄바꿈 */
const enterSubmits = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const textButton = 'min-h-11 px-2 text-xs text-muted hover:text-foreground disabled:opacity-50';

/** 사진 한 장의 코멘트 목록과 쓰기·수정·삭제. 사진이 바뀌면 key로 새로 만든다 */
export function usePhotoComments(
  photoId: string,
  { onCount, onGone }: { onCount: (photoId: string, count: number) => void; onGone: (photoId: string) => void }
) {
  const [comments, setComments] = useState<PhotoComment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setComments(null);
    setError(null);
    const timer = setTimeout(async () => {
      const result = await api<{ comments: PhotoComment[] }>(`/api/album/photos/${photoId}/comments`);
      if (cancelled) return;
      if (result.status === 404) return onGone(photoId);
      if (!result.ok || !result.data) return setError(result.error || '코멘트를 불러오지 못했습니다.');
      const loaded = result.data.comments;
      // 불러오는 사이에 내가 등록한 코멘트가 있으면 남긴다
      setComments((current) => [
        ...loaded,
        ...(current ?? []).filter((c) => !loaded.some((l) => l._id === c._id))
      ]);
      onCount(photoId, loaded.length);
    }, FETCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [photoId, attempt, onCount, onGone]);

  return { comments, setComments, error, retry: () => setAttempt((n) => n + 1) };
}

export function CommentList({
  comments,
  error,
  me,
  onRetry,
  onUpdated,
  onDeleted
}: {
  comments: PhotoComment[] | null;
  error: string | null;
  me: PlayerCode | null;
  onRetry: () => void;
  onUpdated: (comment: PhotoComment) => void;
  onDeleted: (id: string, commentCount: number | null) => void;
}) {
  if (error) {
    return (
      <p className="text-sm text-danger">
        {error}
        <button type="button" onClick={onRetry} className="min-h-11 px-2 underline">
          다시 불러오기
        </button>
      </p>
    );
  }
  if (!comments) return <div className="loading-shimmer h-10 rounded-lg" aria-label="코멘트 불러오는 중" />;
  if (comments.length === 0) return <p className="text-sm text-muted">이날 무슨 일이 있었나요?</p>;
  return (
    <ul className="space-y-3">
      {comments.map((comment) => (
        <CommentItem
          key={comment._id}
          comment={comment}
          mine={comment.author === me}
          onUpdated={onUpdated}
          onDeleted={onDeleted}
        />
      ))}
    </ul>
  );
}

function CommentItem({
  comment,
  mine,
  onUpdated,
  onDeleted
}: {
  comment: PhotoComment;
  mine: boolean;
  onUpdated: (comment: PhotoComment) => void;
  onDeleted: (id: string, commentCount: number | null) => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (editing === null || !editing.trim() || busy) return;
    setBusy(true);
    const result = await api<{ comment: PhotoComment }>(`/api/album/comments/${comment._id}`, {
      method: 'PATCH',
      body: JSON.stringify({ content: editing })
    });
    setBusy(false);
    if (!result.ok || !result.data) return setError(result.error || '수정하지 못했습니다.');
    setError(null);
    setEditing(null);
    onUpdated(result.data.comment);
  };

  const handleDelete = async () => {
    if (busy || !window.confirm('이 코멘트를 삭제할까요?')) return;
    setBusy(true);
    const result = await api<{ commentCount: number }>(`/api/album/comments/${comment._id}`, { method: 'DELETE' });
    setBusy(false);
    if (result.status === 404) return onDeleted(comment._id, null);
    if (!result.ok || !result.data) return setError(result.error || '삭제하지 못했습니다.');
    onDeleted(comment._id, result.data.commentCount);
  };

  return (
    <li>
      <div className="flex items-center gap-2 min-h-6">
        <span className="text-sm font-semibold text-foreground">{getPlayerDisplayName(comment.author)}</span>
        <span className="text-xs text-muted">
          {formatRelativeTime(comment.createdAt)}
          {comment.editedAt && ' · 수정됨'}
        </span>
        {mine && editing === null && (
          <span className="ml-auto flex -my-3 -mr-2">
            <button type="button" onClick={() => setEditing(comment.content)} disabled={busy} className={textButton}>
              수정
            </button>
            <button type="button" onClick={handleDelete} disabled={busy} className={textButton}>
              삭제
            </button>
          </span>
        )}
      </div>
      {editing === null ? (
        <p className="text-sm text-foreground whitespace-pre-wrap break-words">{comment.content}</p>
      ) : (
        <div>
          <textarea
            value={editing}
            onChange={(e) => setEditing(e.target.value)}
            onKeyDown={(e) => {
              if (isComposingKey(e)) return;
              if (e.key === 'Escape') {
                e.stopPropagation();
                setEditing(null);
                setError(null);
              } else if (e.key === 'Enter' && !e.shiftKey && enterSubmits()) {
                e.preventDefault();
                handleSave();
              }
            }}
            maxLength={PHOTO_COMMENT_MAX}
            rows={3}
            autoFocus
            aria-label="코멘트 수정"
            className="mt-1 w-full rounded-lg border border-border-strong bg-surface-hover px-3 py-2 text-base text-foreground"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setError(null);
              }}
              className={textButton}
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={busy || !editing.trim()}
              className={`${textButton} text-accent font-semibold`}
            >
              {busy ? '저장 중...' : '저장'}
            </button>
          </div>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </li>
  );
}

// 하단 고정 입력칸. 등록에 실패하면 쓰던 글을 그대로 둔다
export function CommentComposer({
  photoId,
  draft,
  onDraft,
  onPosted,
  onGone
}: {
  photoId: string;
  draft: string;
  onDraft: (photoId: string, text: string) => void;
  onPosted: (photoId: string, comment: PhotoComment, commentCount: number) => void;
  onGone: (photoId: string) => void;
}) {
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  const input = useRef<HTMLTextAreaElement>(null);

  // 쓰는 만큼 늘어나되 네 줄쯤에서 멈춘다
  useEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, 116)}px`;
  }, [draft]);

  const handlePost = async () => {
    if (lock.current || !draft.trim()) return;
    lock.current = true;
    setPosting(true);
    setError(null);
    const result = await api<{ comment: PhotoComment; commentCount: number }>(`/api/album/photos/${photoId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: draft })
    });
    lock.current = false;
    setPosting(false);
    if (result.status === 404) return onGone(photoId);
    if (!result.ok || !result.data) return setError(result.error || '등록하지 못했습니다.');
    onDraft(photoId, '');
    onPosted(photoId, result.data.comment, result.data.commentCount);
  };

  return (
    <div className="shrink-0 border-t border-border px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
      {error && <p className="pb-1 text-xs text-danger">{error}</p>}
      <div className="flex items-end gap-2">
        <textarea
          ref={input}
          value={draft}
          readOnly={posting}
          onChange={(e) => onDraft(photoId, e.target.value)}
          onKeyDown={(e) => {
            if (isComposingKey(e)) return;
            if (e.key === 'Escape') {
              e.stopPropagation();
              e.currentTarget.blur();
            } else if (e.key === 'Enter' && !e.shiftKey && enterSubmits()) {
              e.preventDefault();
              if (!e.repeat) handlePost();
            }
          }}
          maxLength={PHOTO_COMMENT_MAX}
          rows={1}
          placeholder="코멘트 남기기"
          aria-label="코멘트"
          className="flex-1 min-w-0 min-h-11 resize-none rounded-lg border border-border-strong bg-surface-hover px-3 py-2 text-base text-foreground placeholder:text-muted"
        />
        <button
          type="button"
          onClick={handlePost}
          disabled={posting || !draft.trim()}
          className="inline-flex items-center gap-1 shrink-0 h-11 px-3 rounded-lg bg-accent-gradient text-white text-sm font-semibold disabled:opacity-50"
        >
          <Icon name="send" className="w-4 h-4" />
          등록
        </button>
      </div>
      {draft.length > PHOTO_COMMENT_MAX - 50 && (
        <p className="pt-1 text-xs text-muted tabular-nums">
          {draft.length}/{PHOTO_COMMENT_MAX}
        </p>
      )}
    </div>
  );
}
