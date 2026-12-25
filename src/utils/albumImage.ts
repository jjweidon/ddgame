import exifr from 'exifr';
import { ALBUM_DISPLAY_MAX_EDGE, ALBUM_JPEG_QUALITY, ALBUM_THUMB_MAX_EDGE } from '@/constants/album';

export type ResizedPhoto = {
  display: Blob;
  thumb: Blob;
  width: number;
  height: number;
  takenAt?: string;
};

// <img>로 디코딩하면 브라우저가 EXIF 회전을 적용해 준다
function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('이 브라우저에서 열 수 없는 이미지 형식입니다.'));
    };
    img.src = url;
  });
}

function encode(img: HTMLImageElement, maxEdge: number): Promise<{ blob: Blob; width: number; height: number }> {
  const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return Promise.reject(new Error('이미지를 처리할 수 없습니다.'));
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve({ blob, width, height }) : reject(new Error('이미지 변환에 실패했습니다.'))),
      'image/jpeg',
      ALBUM_JPEG_QUALITY
    )
  );
}

async function readTakenAt(file: File): Promise<string | undefined> {
  try {
    const exif = await exifr.parse(file, ['DateTimeOriginal', 'CreateDate']);
    const date: unknown = exif?.DateTimeOriginal ?? exif?.CreateDate;
    return date instanceof Date && !Number.isNaN(date.getTime()) ? date.toISOString() : undefined;
  } catch {
    return undefined;
  }
}

/** 보기용(긴 변 2048px)·썸네일(400px) JPEG를 만든다. 다시 인코딩하므로 위치 등 EXIF 정보는 남지 않는다 */
export async function resizePhoto(file: File): Promise<ResizedPhoto> {
  const [img, takenAt] = await Promise.all([loadImage(file), readTakenAt(file)]);
  const display = await encode(img, ALBUM_DISPLAY_MAX_EDGE);
  const thumb = await encode(img, ALBUM_THUMB_MAX_EDGE);
  return { display: display.blob, thumb: thumb.blob, width: display.width, height: display.height, takenAt };
}
