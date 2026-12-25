import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/mongodb';
import Album from '@/models/Album';
import Photo from '@/models/Photo';
import { jsonError } from '@/server/insung/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, requireMember } from '@/server/album/common';
import { photoKey, signUpload } from '@/server/album/storage';
import { ALBUM_DAILY_PHOTO_LIMIT, ALBUM_MAX_FILES_PER_BATCH } from '@/constants/album';

export const dynamic = 'force-dynamic';

// 업로드 허가: 사진마다 새 ID와 R2 직접 업로드용 서명 URL(보기용·썸네일)을 발급
export async function POST(request: Request) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;

    const body = await request.json().catch(() => ({}));
    const { albumId } = body;
    const count = Number(body.count);
    if (!isObjectId(albumId)) return jsonError('유효하지 않은 앨범 ID입니다.', 400);
    if (!Number.isInteger(count) || count < 1 || count > ALBUM_MAX_FILES_PER_BATCH) {
      return jsonError(`한 번에 1~${ALBUM_MAX_FILES_PER_BATCH}장까지 올릴 수 있습니다.`, 400);
    }
    if (!(await Album.exists({ _id: albumId }))) return jsonError('앨범을 찾을 수 없습니다.', 404);

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recent = await Photo.countDocuments({ uploader: auth.me, createdAt: { $gte: since } });
    if (recent + count > ALBUM_DAILY_PHOTO_LIMIT) {
      return jsonError(
        `하루 업로드 한도(${ALBUM_DAILY_PHOTO_LIMIT}장)를 넘습니다. 남은 수: ${Math.max(0, ALBUM_DAILY_PHOTO_LIMIT - recent)}장`,
        429,
        { code: 'daily_limit' }
      );
    }

    const uploads = await Promise.all(
      Array.from({ length: count }, async () => {
        const photoId = new mongoose.Types.ObjectId().toString();
        const [displayUrl, thumbUrl] = await Promise.all([
          signUpload(photoKey(albumId, photoId, 'display')),
          signUpload(photoKey(albumId, photoId, 'thumb'))
        ]);
        return { photoId, displayUrl, thumbUrl };
      })
    );
    return NextResponse.json({ success: true, data: { uploads } });
  } catch (error: any) {
    console.error('업로드 URL 발급 오류:', error);
    return jsonError(error.message || '업로드 준비 중 오류가 발생했습니다.', 500);
  }
}
