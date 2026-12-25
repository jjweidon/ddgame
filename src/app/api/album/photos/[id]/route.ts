import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import { jsonError } from '@/server/insung/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, pickCover, requireMember } from '@/server/album/common';
import { deleteObjects, photoKey } from '@/server/album/storage';

export const dynamic = 'force-dynamic';

// 사진 삭제: 올린 사람만. R2 파일도 함께 지운다
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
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
