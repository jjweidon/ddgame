import Link from 'next/link';
import Icon from '@/components/Icon';
import { ALBUM_COLORS } from '@/constants/album';
import { Album } from '@/components/album/shared';

// 책장에 꽂힌 천 표지 앨범
export default function AlbumCover({ album }: { album: Album }) {
  return (
    <Link
      href={`/album/${album._id}`}
      className="album-cover flex flex-col aspect-[3/4] min-w-0 pl-[22px] pr-3.5 pt-3.5 pb-3 text-white"
      style={{ backgroundColor: ALBUM_COLORS[album.color].value }}
    >
      <span className="grid place-items-center w-full aspect-square shrink-0 overflow-hidden bg-black/20">
        {album.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={album.coverUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
        ) : (
          <Icon name="photo" className="w-8 h-8" strokeWidth={1.5} />
        )}
      </span>
      <span className="flex flex-1 min-h-0 flex-col justify-center">
        <span className="font-semibold truncate">{album.title}</span>
        <span className="text-xs tabular-nums">
          {album.date.slice(5).replace('-', '.')} · {album.photoCount}장
        </span>
      </span>
    </Link>
  );
}
