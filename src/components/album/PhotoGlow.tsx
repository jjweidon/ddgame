import { ALBUM_COLORS, AlbumColor } from '@/constants/album';

const LIGHTS = 3;

// 사진 색으로 물든 배경 빛. 사진이 없으면 표지 색을 쓴다
export default function PhotoGlow({ urls, color }: { urls: string[]; color: AlbumColor }) {
  return (
    <div className="album-glow" aria-hidden="true">
      {Array.from({ length: LIGHTS }, (_, i) => (
        <span
          key={i}
          style={
            urls.length > 0
              ? { backgroundImage: `url("${urls[i % urls.length]}")` }
              : { backgroundColor: ALBUM_COLORS[color].value }
          }
        />
      ))}
    </div>
  );
}
