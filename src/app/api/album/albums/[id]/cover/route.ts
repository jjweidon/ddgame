import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo from '@/models/Photo';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, serializeAlbum } from '@/server/album/common';

export const dynamic = 'force-dynamic';

// 대표 사진 지정: 앨범을 만든 사람만, 그 앨범에 있는 사진만
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    const photoId = (await request.json().catch(() => null))?.photoId;
    if (!isObjectId(id) || !isObjectId(photoId)) return jsonError('유효하지 않은 ID입니다.', 400);

    const album = await Album.findById(id).select({ createdBy: 1 }).lean<IAlbum>();
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);
    if (album.createdBy !== auth.me) return jsonError('앨범을 만든 사람만 대표 사진을 바꿀 수 있습니다.', 403);
    if (!(await Photo.exists({ _id: photoId, albumId: id }))) return jsonError('이 앨범에 없는 사진입니다.', 404);

    const updated = await Album.findByIdAndUpdate(id, { $set: { coverPhotoId: photoId } }, { new: true }).lean<IAlbum>();
    return NextResponse.json({ success: true, data: { album: await serializeAlbum(updated!) } });
  } catch (error: any) {
    console.error('대표 사진 지정 오류:', error);
    return jsonError(error.message || '대표 사진 지정 중 오류가 발생했습니다.', 500);
  }
}
