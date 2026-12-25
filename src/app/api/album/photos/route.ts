import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo from '@/models/Photo';
import { jsonError, requireMember } from '@/server/auth';
import { isDuplicateKeyError } from '@/server/insung/quotes';
import { isObjectId, serializePhoto } from '@/server/album/common';
import { deleteObjects, getObjectSize, photoKey } from '@/server/album/storage';
import { ALBUM_MAX_DISPLAY_BYTES, ALBUM_MAX_THUMB_BYTES } from '@/constants/album';

export const dynamic = 'force-dynamic';

const MAX_EDGE = 20000;
const isDimension = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= MAX_EDGE;

/** 올리는 사이에 앨범이 지워졌으면 이미 올라간 파일도 치운다 */
const discardUpload = (keys: string[]) =>
  deleteObjects(keys).catch((error) => console.error('지워진 앨범의 업로드 파일 정리 실패:', error));

// 업로드 확정: R2에 두 파일이 실제로 올라왔는지 확인한 뒤 사진을 등록 (한 장씩)
export async function POST(request: Request) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;

    const body = await request.json().catch(() => ({}));
    const { albumId, photoId, width, height } = body;
    if (!isObjectId(albumId) || !isObjectId(photoId)) return jsonError('유효하지 않은 ID입니다.', 400);
    if (!isDimension(width) || !isDimension(height)) return jsonError('사진 크기 정보가 올바르지 않습니다.', 400);
    const takenAt = typeof body.takenAt === 'string' ? new Date(body.takenAt) : null;
    const validTakenAt = takenAt && !Number.isNaN(takenAt.getTime()) ? takenAt : undefined;

    const album = await Album.findById(albumId).select({ date: 1, coverPhotoId: 1 }).lean<IAlbum>();
    const keys = [photoKey(albumId, photoId, 'display'), photoKey(albumId, photoId, 'thumb')];
    if (!album) {
      await discardUpload(keys);
      return jsonError('앨범을 찾을 수 없습니다.', 404);
    }

    const [displayBytes, thumbBytes] = await Promise.all(keys.map(getObjectSize));
    if (displayBytes === null || thumbBytes === null) {
      return jsonError('업로드된 파일을 찾을 수 없습니다. 다시 올려 주세요.', 400);
    }
    if (displayBytes > ALBUM_MAX_DISPLAY_BYTES || thumbBytes > ALBUM_MAX_THUMB_BYTES) {
      await deleteObjects(keys);
      return jsonError('파일이 너무 큽니다.', 400);
    }

    const now = new Date();
    let photo;
    try {
      photo = await Photo.create({
        _id: photoId,
        albumId,
        uploader: auth.me,
        width,
        height,
        bytes: displayBytes + thumbBytes,
        takenAt: validTakenAt,
        sortAt: validTakenAt ?? now,
        createdAt: now
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) return jsonError('이미 등록된 사진입니다.', 409);
      throw error;
    }

    const { matchedCount } = await Album.updateOne(
      { _id: albumId },
      { $inc: { photoCount: 1 }, ...(!album.coverPhotoId && { $set: { coverPhotoId: photo._id } }) }
    );
    if (matchedCount === 0) {
      await Photo.deleteOne({ _id: photo._id });
      await discardUpload(keys);
      return jsonError('앨범을 찾을 수 없습니다.', 404);
    }

    return NextResponse.json(
      { success: true, data: { photo: await serializePhoto(photo.toObject(), album.date) } },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('사진 등록 오류:', error);
    return jsonError(error.message || '사진 등록 중 오류가 발생했습니다.', 500);
  }
}
