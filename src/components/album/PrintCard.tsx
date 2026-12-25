import Icon from '@/components/Icon';
import { Photo, photoAlt } from '@/components/album/shared';

/** 사진 ID로 정한 고정 기울기 (-1.5°~1.5°). 다시 그려도 흔들리지 않는다 */
export const tiltOf = (id: string) => (parseInt(id.slice(-4), 16) % 31) / 10 - 1.5;

/** 필름 카메라식 날짜: '26 12 25 */
const dateStamp = (takenAt: string) => {
  const d = new Date(takenAt);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `'${pad(d.getFullYear() % 100)} ${pad(d.getMonth() + 1)} ${pad(d.getDate())}`;
};

// 흰 테두리 인화지 한 장
export default function PrintCard({ photo, onOpen }: { photo: Photo; onOpen: () => void }) {
  const counts = new Map<string, number>();
  photo.reactions.forEach((r) => counts.set(r.kind, (counts.get(r.kind) ?? 0) + 1));
  const topKinds = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([kind]) => kind);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="album-print block w-full min-w-0 text-left"
      style={{ '--tilt': `${tiltOf(photo._id)}deg` } as React.CSSProperties}
    >
      <span className="relative block aspect-square overflow-hidden bg-black/10">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={photo.thumbUrl} alt={photoAlt(photo)} loading="lazy" className="w-full h-full object-cover" />
        {photo.takenAt && (
          <span className="album-datestamp absolute right-1.5 bottom-1 text-xs">{dateStamp(photo.takenAt)}</span>
        )}
      </span>
      <span className="flex items-center gap-1.5 h-11">
        <span className="album-hand flex-1 min-w-0 truncate text-[22px] leading-none">{photo.title}</span>
        {topKinds.length > 0 && (
          <span
            role="img"
            aria-label={`반응 ${photo.reactions.length}개`}
            className="flex shrink-0 items-center text-xs text-[var(--album-ink-muted)] tabular-nums"
          >
            <span className="album-emoji text-sm">{topKinds.join('')}</span>
            <span className="ml-0.5">{photo.reactions.length}</span>
          </span>
        )}
        {photo.commentCount > 0 && (
          <span
            className="flex shrink-0 items-center gap-0.5 text-xs text-[var(--album-ink-muted)] tabular-nums"
            aria-label={`코멘트 ${photo.commentCount}개`}
          >
            <Icon name="message" className="w-3.5 h-3.5" />
            {photo.commentCount}
          </span>
        )}
      </span>
    </button>
  );
}
