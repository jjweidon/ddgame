'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import type { PlayerCode } from '@/components/LoginModal';
import FloatingBox from '@/components/album/FloatingBox';
import { isComposingKey, Photo } from '@/components/album/shared';
import { BASE_REACTIONS, PICKER_EMOJIS } from '@/constants/album';
import { parseEmoji } from '@/utils/emoji';
import { getPlayerDisplayName } from '@/utils/playerNames';

const LONG_PRESS_MS = 400;
const MOVE_TOLERANCE_PX = 10; // 이보다 움직이면 스크롤로 본다

// 이모지 반응. 짧게 누르면 반응, 꾹 누르면(마우스는 올리면) 누가 눌렀는지 보여 준다
export default function Reactions({
  photo,
  me,
  onReact
}: {
  photo: Photo;
  me: PlayerCode | null;
  onReact: (photo: Photo, kind: string) => void;
}) {
  const [bubble, setBubble] = useState<{ kind: string; anchor: HTMLElement } | null>(null);
  const [picker, setPicker] = useState<HTMLElement | null>(null);
  const press = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const longPressed = useRef(false);

  const cancelPress = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
  };
  useEffect(() => cancelPress, []);

  const namesOf = (kind: string) =>
    photo.reactions.filter((r) => r.kind === kind).map((r) => getPlayerDisplayName(r.player));
  const extras = photo.reactions.map((r) => r.kind).filter((kind) => !(BASE_REACTIONS as readonly string[]).includes(kind));
  const kinds = [...new Set([...BASE_REACTIONS, ...extras])];
  const bubbleNames = bubble ? namesOf(bubble.kind) : [];

  const pill =
    'album-press inline-flex items-center justify-center gap-1.5 h-11 min-w-11 px-2.5 rounded-full bg-surface-hover text-foreground';

  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="반응">
      {kinds.map((kind) => {
        const names = namesOf(kind);
        const mine = photo.reactions.some((r) => r.kind === kind && r.player === me);
        return (
          <button
            key={kind}
            type="button"
            aria-pressed={mine}
            aria-label={names.length > 0 ? `${kind} 반응, ${names.join(', ')}` : `${kind} 반응`}
            className={`${pill} ${mine ? 'ring-[1.5px] ring-accent' : ''}`}
            onPointerDown={(e) => {
              longPressed.current = false;
              if (e.pointerType === 'mouse') return;
              cancelPress();
              const anchor = e.currentTarget;
              press.current = {
                x: e.clientX,
                y: e.clientY,
                timer: setTimeout(() => {
                  longPressed.current = true;
                  setBubble({ kind, anchor });
                }, LONG_PRESS_MS)
              };
            }}
            onPointerMove={(e) => {
              const start = press.current;
              if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE_PX) cancelPress();
            }}
            onPointerUp={cancelPress}
            onPointerCancel={cancelPress}
            onContextMenu={(e) => e.preventDefault()}
            onPointerEnter={(e) => e.pointerType === 'mouse' && setBubble({ kind, anchor: e.currentTarget })}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setBubble(null)}
            onFocus={(e) => e.currentTarget.matches(':focus-visible') && setBubble({ kind, anchor: e.currentTarget })}
            onBlur={() => setBubble(null)}
            onClick={(e) => {
              // 꾹 누른 뒤 손을 뗀 것은 반응이 아니다 (키보드 클릭은 detail이 0)
              if (longPressed.current && e.detail > 0) {
                longPressed.current = false;
                return;
              }
              onReact(photo, kind);
            }}
          >
            <span className="album-emoji text-xl">{kind}</span>
            {names.length > 0 && <span className="text-sm tabular-nums">{names.length}</span>}
          </button>
        );
      })}
      <button
        type="button"
        aria-label="다른 이모지 고르기"
        aria-expanded={picker !== null}
        className={pill}
        onClick={(e) => setPicker(picker ? null : e.currentTarget)}
      >
        <Icon name="plus" className="w-5 h-5" />
      </button>

      {bubble && bubbleNames.length > 0 && (
        <FloatingBox
          anchor={bubble.anchor}
          onClose={() => setBubble(null)}
          closeOnScroll
          arrow
          role="tooltip"
          className="max-w-[calc(100vw-1rem)] px-3 py-2 rounded-[10px] bg-[#edf1ea] text-[#1d2622] text-sm shadow-lg pointer-events-none"
        >
          {bubbleNames.join(', ')}
        </FloatingBox>
      )}
      {picker && (
        <EmojiPicker
          anchor={picker}
          onClose={() => {
            picker.focus({ preventScroll: true });
            setPicker(null);
          }}
          onPick={(kind) => {
            picker.focus({ preventScroll: true });
            setPicker(null);
            // 고른 이모지가 이미 내 반응이면 취소하지 않고 그대로 둔다
            if (!photo.reactions.some((r) => r.player === me && r.kind === kind)) onReact(photo, kind);
          }}
        />
      )}
    </div>
  );
}

function EmojiPicker({
  anchor,
  onClose,
  onPick
}: {
  anchor: HTMLElement;
  onClose: () => void;
  onPick: (kind: string) => void;
}) {
  const [text, setText] = useState('');
  const custom = parseEmoji(text);

  return (
    <FloatingBox
      anchor={anchor}
      onClose={onClose}
      role="group"
      aria-label="이모지 고르기"
      className="w-[min(332px,calc(100vw-1rem))] rounded-lg border border-border bg-surface shadow-lg"
    >
      <div className="flex gap-2 p-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (isComposingKey(e) || e.key !== 'Enter') return;
            e.preventDefault();
            if (custom) onPick(custom);
          }}
          placeholder="키보드로 직접 입력"
          aria-label="이모지 직접 입력"
          className="flex-1 min-w-0 h-11 rounded-lg border border-border-strong bg-surface-hover px-3 text-base text-foreground placeholder:text-muted"
        />
        <button
          type="button"
          disabled={!custom}
          onClick={() => custom && onPick(custom)}
          className="h-11 px-3 rounded-lg border border-border-strong text-sm text-foreground disabled:opacity-50"
        >
          넣기
        </button>
      </div>
      {text.trim() !== '' && !custom && <p className="px-3 pb-1 text-xs text-danger">이모지 하나만 넣을 수 있어요.</p>}
      <div className="grid grid-cols-7 max-h-[min(232px,30dvh)] overflow-y-auto overscroll-contain px-2 pb-2">
        {PICKER_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onPick(emoji)}
            className="album-emoji grid place-items-center h-11 rounded-lg text-2xl hover:bg-surface-hover"
          >
            {emoji}
          </button>
        ))}
      </div>
    </FloatingBox>
  );
}
