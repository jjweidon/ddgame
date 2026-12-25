import type { PlayerCode } from '@/components/LoginModal';
import type { AlbumColor, ReactionKind } from '@/constants/album';
import { josa } from '@/utils/korean';
import { getPlayerDisplayName } from '@/utils/playerNames';

export type Album = {
  _id: string;
  title: string;
  date: string;
  description: string;
  createdBy: PlayerCode;
  photoCount: number;
  createdAt: string;
  color: AlbumColor;
  place: string;
  members: PlayerCode[];
  coverPhotoId: string | null;
  coverUrl: string | null;
  coverDisplayUrl: string | null; // 배너용 큰 사진
};

export type Reaction = { player: PlayerCode; kind: ReactionKind; at: string };

export type PhotoComment = {
  _id: string;
  author: PlayerCode;
  content: string;
  createdAt: string;
  editedAt: string | null;
};

export type Photo = {
  _id: string;
  uploader: PlayerCode;
  width: number;
  height: number;
  takenAt: string | null;
  createdAt: string;
  title: string;
  titledBy: PlayerCode | null;
  reactions: Reaction[];
  commentCount: number;
  thumbUrl: string;
  displayUrl: string;
  downloadUrl: string;
};

export async function api<T = any>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data?: T; error?: string; body: any }> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
    });
  } catch {
    return { ok: false, status: 0, error: '연결이 끊겼어요. 잠시 뒤 다시 시도해 주세요.', body: {} };
  }
  const body = await response.json().catch(() => ({}));
  return { ok: response.ok && body.success, status: response.status, data: body.data, error: body.error, body };
}

export const getKstToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const formatAlbumDate = (date: string) => date.replaceAll('-', '.');

export const formatDateTime = (value: string) => {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 방금 · 5분 전 · 3시간 전 · 2일 전, 7일이 넘으면 날짜 */
export const formatRelativeTime = (value: string) => {
  const minutes = Math.floor((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}시간 전`;
  if (minutes <= 7 * 24 * 60) return `${Math.floor(minutes / (24 * 60))}일 전`;
  return formatDateTime(value).slice(0, 10);
};

/** 이름 + 이/가. 예) 재웅이, 진호가 */
export const playerSubject = (player: PlayerCode) => {
  const name = getPlayerDisplayName(player);
  return `${name}${josa(name, '이/가')}`;
};

export const photoAlt = (photo: Photo) => photo.title || `${playerSubject(photo.uploader)} 올린 사진`;

export const PHOTO_GONE_MESSAGE = '지워진 사진이에요.';

/** 한글 조합을 끝내는 Enter인지. Safari는 조합이 끝난 뒤 keyCode 229로 온다 */
export const isComposingKey = (e: React.KeyboardEvent) => e.nativeEvent.isComposing || e.keyCode === 229;
