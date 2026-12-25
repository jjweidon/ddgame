'use client';

import { useCallback, useRef } from 'react';
import type { PlayerCode } from '@/components/LoginModal';
import type { ReactionKind } from '@/constants/album';
import { api, Photo, Reaction } from '@/components/album/shared';

const SEND_DELAY_MS = 300; // 연타하면 마지막 선택만 보낸다 (쓰기 제한 분당 30회)

type Pending = {
  confirmed: Reaction[]; // 서버에 저장된 것으로 확인한 값
  wanted: ReactionKind | null;
  sending: boolean;
  timer?: ReturnType<typeof setTimeout>;
};

const kindOf = (reactions: Reaction[], player: PlayerCode) =>
  reactions.find((r) => r.player === player)?.kind ?? null;

/** 도장 찍기: 화면에 먼저 반영하고, 실패하면 서버 값으로 되돌린다 */
export function useReactions({
  me,
  onChange,
  onError,
  onGone
}: {
  me: PlayerCode | null;
  onChange: (photoId: string, change: Partial<Photo>) => void;
  onError: (message: string) => void;
  onGone: (photoId: string) => void;
}) {
  const pendings = useRef(new Map<string, Pending>());

  const send = useCallback(
    async (photoId: string, player: PlayerCode) => {
      const pending = pendings.current.get(photoId);
      if (!pending || pending.sending) return;
      const kind = pending.wanted;
      if (kind === kindOf(pending.confirmed, player)) {
        pendings.current.delete(photoId);
        return;
      }

      pending.sending = true;
      const result = await api<{ reactions: Reaction[] }>(`/api/album/photos/${photoId}/reaction`, {
        method: kind ? 'PUT' : 'DELETE',
        ...(kind && { body: JSON.stringify({ kind }) })
      });
      pending.sending = false;

      if (!result.ok || !result.data) {
        clearTimeout(pending.timer);
        pendings.current.delete(photoId);
        if (result.status === 404) return onGone(photoId);
        onChange(photoId, { reactions: pending.confirmed });
        return onError(result.error || '도장을 찍지 못했어요.');
      }
      pending.confirmed = result.data.reactions;
      if (pending.wanted === kind) {
        clearTimeout(pending.timer);
        pendings.current.delete(photoId);
        onChange(photoId, { reactions: result.data.reactions });
      } else {
        send(photoId, player); // 보내는 사이에 다른 도장을 눌렀다
      }
    },
    [onChange, onError, onGone]
  );

  return useCallback(
    (photo: Photo, kind: ReactionKind) => {
      if (!me) return;
      const pending: Pending = pendings.current.get(photo._id) ?? {
        confirmed: photo.reactions,
        wanted: kindOf(photo.reactions, me),
        sending: false
      };
      pending.wanted = pending.wanted === kind ? null : kind;
      pendings.current.set(photo._id, pending);

      const others = pending.confirmed.filter((r) => r.player !== me);
      onChange(photo._id, {
        reactions: pending.wanted
          ? [...others, { player: me, kind: pending.wanted, at: new Date().toISOString() }]
          : others
      });
      clearTimeout(pending.timer);
      pending.timer = setTimeout(() => send(photo._id, me), SEND_DELAY_MS);
    },
    [me, onChange, send]
  );
}
