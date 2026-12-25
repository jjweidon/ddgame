import mongoose from 'mongoose';
import { IAlbum } from '@/models/Album';
import Photo, { IPhoto, IPhotoReaction } from '@/models/Photo';
import PhotoComment, { IPhotoComment } from '@/models/PhotoComment';
import { photoKey, signView } from '@/server/album/storage';
import { VALID_PLAYERS } from '@/models/Game';
import { isValidPlayer } from '@/server/auth';
import {
  ALBUM_COLOR_KEYS,
  ALBUM_DESCRIPTION_MAX,
  ALBUM_PLACE_MAX,
  ALBUM_TITLE_MAX,
  DEFAULT_ALBUM_COLOR,
  LEGACY_REACTIONS,
  PHOTO_COMMENT_MAX
} from '@/constants/album';

export const isObjectId = (value: unknown): value is string =>
  typeof value === 'string' && mongoose.Types.ObjectId.isValid(value) && /^[a-f\d]{24}$/i.test(value);

type AlbumFields = Pick<IAlbum, 'title' | 'date' | 'description' | 'color' | 'place' | 'members'>;

/**
 * 앨범 입력값 확인. 비운 선택 항목은 unset에 담는다.
 * 제목과 날짜 말고는 요청에 아예 없으면 건드리지 않는다.
 */
export function parseAlbumFields(body: any):
  | { fields: AlbumFields; unset: Record<string, 1> }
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

  const fields: AlbumFields = { title, date };
  const unset: Record<string, 1> = {};
  if (body.description !== undefined) {
    if (description) fields.description = description;
    else unset.description = 1;
  }

  if (body.color !== undefined) {
    if (!ALBUM_COLOR_KEYS.includes(body.color)) return { error: '표지 색이 올바르지 않습니다.' };
    fields.color = body.color;
  }
  if (body.place !== undefined) {
    if (typeof body.place !== 'string') return { error: '장소가 올바르지 않습니다.' };
    const place = body.place.trim();
    if (place.length > ALBUM_PLACE_MAX) return { error: `장소는 ${ALBUM_PLACE_MAX}자 이하여야 합니다.` };
    if (place) fields.place = place;
    else unset.place = 1;
  }
  if (body.members !== undefined) {
    if (!Array.isArray(body.members) || !body.members.every(isValidPlayer)) {
      return { error: '함께한 사람이 올바르지 않습니다.' };
    }
    const members = VALID_PLAYERS.filter((player) => body.members.includes(player));
    if (members.length > 0) fields.members = members;
    else unset.members = 1;
  }
  return { fields, unset };
}

export async function serializeAlbum(album: IAlbum) {
  const albumId = String(album._id);
  const coverPhotoId = album.coverPhotoId ? String(album.coverPhotoId) : null;
  const [coverUrl, coverDisplayUrl] = coverPhotoId
    ? await Promise.all([
        signView(photoKey(albumId, coverPhotoId, 'thumb')),
        signView(photoKey(albumId, coverPhotoId, 'display'))
      ])
    : [null, null];
  // 새 항목이 없는 예전 문서도 있어서 여기서 기본값을 채운다 (.lean()은 스키마 기본값을 넣지 않음)
  return {
    _id: albumId,
    title: album.title,
    date: album.date,
    description: album.description || '',
    createdBy: album.createdBy,
    photoCount: album.photoCount,
    createdAt: album.createdAt,
    color: album.color ?? DEFAULT_ALBUM_COLOR,
    place: album.place ?? '',
    members: album.members ?? [],
    coverPhotoId,
    coverUrl,
    coverDisplayUrl
  };
}

export const serializeReactions = (reactions?: IPhotoReaction[]) =>
  (reactions ?? []).map(({ player, kind, at }) => ({
    player,
    kind: LEGACY_REACTIONS[kind] ?? kind,
    at
  }));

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
    title: photo.title ?? '',
    titledBy: photo.titledBy ?? null,
    reactions: serializeReactions(photo.reactions),
    commentCount: photo.commentCount ?? 0,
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

// === 코멘트 ===

/** 코멘트 본문 확인. 줄바꿈은 \n으로 통일한다 */
export function parseCommentContent(body: any): { content: string } | { error: string } {
  const content = typeof body?.content === 'string' ? body.content.replace(/\r\n?/g, '\n').trim() : '';
  if (!content) return { error: '코멘트를 입력하세요.' };
  if (content.length > PHOTO_COMMENT_MAX) return { error: `코멘트는 ${PHOTO_COMMENT_MAX}자 이하여야 합니다.` };
  return { content };
}

export const serializeComment = (comment: IPhotoComment) => ({
  _id: String(comment._id),
  author: comment.author,
  content: comment.content,
  createdAt: comment.createdAt,
  editedAt: comment.editedAt ?? null
});

/** 코멘트 수를 실제로 세어 사진에 저장한다. 그사이 사진이 지워졌으면 null */
export async function recalcCommentCount(photoId: unknown): Promise<number | null> {
  const commentCount = await PhotoComment.countDocuments({ photoId });
  const { matchedCount } = await Photo.updateOne({ _id: photoId }, { $set: { commentCount } });
  return matchedCount === 0 ? null : commentCount;
}
