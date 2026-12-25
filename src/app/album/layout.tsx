import type { Viewport } from 'next';
import { Nanum_Pen_Script } from 'next/font/google';
import '@/styles/album.css';

// 사진 제목과 추억 문구에만 쓰는 손글씨. 한글 글꼴이 커서 미리 받지 않는다
const pen = Nanum_Pen_Script({
  weight: '400',
  variable: '--font-pen',
  display: 'swap',
  preload: false
});

// 하단 고정 입력칸이 홈 인디케이터를 피하려면 safe-area 값이 필요하다
export const viewport: Viewport = { viewportFit: 'cover' };

export default function AlbumLayout({ children }: { children: React.ReactNode }) {
  return <div className={`album-theme ${pen.variable}`}>{children}</div>;
}
