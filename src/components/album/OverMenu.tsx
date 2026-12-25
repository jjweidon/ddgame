'use client';

import { useEffect, useRef, useState } from 'react';
import Icon, { IconName } from '@/components/Icon';

export type OverMenuItem = {
  label: string;
  icon: IconName;
  danger?: boolean;
  disabled?: boolean;
} & ({ href: string } | { onSelect: () => void });

// 사진 위에 놓는 더보기 버튼과 메뉴
export default function OverMenu({ items }: { items: OverMenuItem[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    // 뷰어를 닫는 Esc보다 먼저 받는다
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      setOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className="album-over"
        aria-label="더보기"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <Icon name="dots" className="w-6 h-6" />
      </button>
      {open && (
        <div className="absolute right-0 top-full mt-2 w-48 py-1 rounded-lg border border-border bg-surface shadow-lg z-10">
          {items.map((item) => {
            const className = `flex items-center gap-2 w-full min-h-11 px-4 text-sm text-left hover:bg-surface-hover disabled:text-muted disabled:hover:bg-transparent ${
              item.danger ? 'text-danger' : 'text-foreground'
            }`;
            const content = (
              <>
                <Icon name={item.icon} className="w-4 h-4" />
                {item.label}
              </>
            );
            return 'href' in item ? (
              <a key={item.label} href={item.href} className={className} onClick={() => setOpen(false)}>
                {content}
              </a>
            ) : (
              <button
                key={item.label}
                type="button"
                disabled={item.disabled}
                className={className}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
              >
                {content}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
