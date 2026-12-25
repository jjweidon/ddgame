import mongoose from 'mongoose';
import { IAlbum } from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import { PlayerCode } from '@/models/Game';
import { getSessionPlayer, jsonError } from '@/server/insung/auth';
import { photoKey, signView } from '@/server/album/storage';
import { ALBUM_DESCRIPTION_MAX, ALBUM_TITLE_MAX } from '@/constants/album';

/** 로그인한 5명만 사진첩을 쓴다. 아니면 401 응답을 돌려준다 */
export async function requireMember(): Promise<{ me: PlayerCode } | { response: Response }> {
  const me = await getSessionPlayer();
  if (!me) return { response: jsonError('로그인이 필요합니다.', 401, { requiresLogin: true }) };
  return { me };
}

export const isObjectId = (value: unknown): value is string =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);

export function parseAlbumFields(body: any):
  | { fields: { title: string; date: string; description?: string } }
  | { error: string } {
  const title = typeof body?.title === 'string' ? body.title.trim() : '';
  const date = typeof body?.date === 'string' ? body.date : '';
  const description = typeof body?.description === 'string' ? body.description.trim() : '';
  if (!title) return { error: '앨범 제목을 입력하세요.' };
  if (title.length > ALBUM_TITLE_MAX) return { error: `제목은 ${ALBUM_TITLE_MAX}자 이하여야 합니다.` };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) {
    return { error: '날짜 형식이 올바르지 않습니다.' };
  }
  if (description.length > ALBUM_DESCRIPTION_MAX) {
    return { error: `설명은 ${ALBUM_DESCRIPTION_MAX}자 이하여야 합니다.` };
  }
  return { fields: { title, date, ...(description && { description }) } };
}

export async function serializeAlbum(album: IAlbum) {
  const albumId = String(album._id);
  return {
    _id: albumId,
    title: album.title,
    date: album.date,
    description: album.description || '',
    createdBy: album.createdBy,
    photoCount: album.photoCount,
    createdAt: album.createdAt,
    coverUrl: album.coverPhotoId
      ? await signView(photoKey(albumId, String(album.coverPhotoId), 'thumb'))
      : null
  };
}

export async function serializePhoto(photo: IPhoto, albumDate: string) {
  const albumId = String(photo.albumId);
  const photoId = String(photo._id);
  const display = photoKey(albumId, photoId, 'display');
  const [thumbUrl, displayUrl, downloadUrl] = await Promise.all([
    signView(photoKey(albumId, photoId, 'thumb')),
    signView(display),
    signView(display, `ddfam-${albumDate}-${photoId.slice(-6)}.jpg`)
  ]);
  return {
    _id: photoId,
    uploader: photo.uploader,
    width: photo.width,
    height: photo.height,
    takenAt: photo.takenAt ?? null,
    createdAt: photo.createdAt,
    thumbUrl,
    displayUrl,
    downloadUrl
  };
}

/** 대표 사진이 없거나 지워졌으면 가장 이른 사진으로 다시 지정 */
export async function pickCover(albumId: string) {
  const first = await Photo.findOne({ albumId }).sort({ sortAt: 1, _id: 1 }).select({ _id: 1 }).lean<{ _id: unknown }>();
  return first ? first._id : undefined;
}
