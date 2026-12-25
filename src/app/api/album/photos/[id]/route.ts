import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import PhotoComment from '@/models/PhotoComment';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, pickCover, serializePhoto } from '@/server/album/common';
import { deleteObjects, photoKey } from '@/server/album/storage';
import { PHOTO_TITLE_MAX } from '@/constants/album';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

// 사진 제목: 5명 누구나. 비우면 제목을 지운다
export async function PATCH(request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 사진 ID입니다.', 400);

    const body = await request.json().catch(() => null);
    if (typeof body?.title !== 'string') return jsonError('제목이 올바르지 않습니다.', 400);
    const title = body.title.replace(/\s+/g, ' ').trim();
    if (title.length > PHOTO_TITLE_MAX) return jsonError(`제목은 ${PHOTO_TITLE_MAX}자 이하여야 합니다.`, 400);

    const photo = await Photo.findByIdAndUpdate(
      id,
      title ? { $set: { title, titledBy: auth.me } } : { $unset: { title: 1, titledBy: 1 } },
      { new: true }
    ).lean<IPhoto>();
    if (!photo) return jsonError('지워진 사진이에요.', 404);
    const album = await Album.findById(photo.albumId).select({ date: 1 }).lean<IAlbum>();
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);
    return NextResponse.json({ success: true, data: { photo: await serializePhoto(photo, album.date) } });
  } catch (error: any) {
    console.error('사진 제목 저장 오류:', error);
    return jsonError(error.message || '제목 저장 중 오류가 발생했습니다.', 500);
  }
}

// 사진 삭제: 올린 사람만. R2 파일과 코멘트도 함께 지운다
export async function DELETE(_request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 사진 ID입니다.', 400);

    const photo = await Photo.findById(id).select({ albumId: 1, uploader: 1 }).lean<IPhoto>();
    if (!photo) return jsonError('사진을 찾을 수 없습니다.', 404);
    if (photo.uploader !== auth.me) return jsonError('본인이 올린 사진만 삭제할 수 있습니다.', 403);

    const albumId = String(photo.albumId);
    const { deletedCount } = await Photo.deleteOne({ _id: id });
    if (deletedCount === 0) return NextResponse.json({ success: true });

    await PhotoComment.deleteMany({ photoId: id });
    await deleteObjects([photoKey(albumId, id, 'display'), photoKey(albumId, id, 'thumb')]);
    const album = await Album.findOneAndUpdate({ _id: albumId }, { $inc: { photoCount: -1 } }, { new: true }).select({ coverPhotoId: 1 });
    if (album && String(album.coverPhotoId) === id) {
      const cover = await pickCover(albumId);
      await Album.updateOne({ _id: albumId }, cover ? { $set: { coverPhotoId: cover } } : { $unset: { coverPhotoId: 1 } });
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('사진 삭제 오류:', error);
    return jsonError(error.message || '사진 삭제 중 오류가 발생했습니다.', 500);
  }
}
