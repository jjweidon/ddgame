import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import { jsonError } from '@/server/insung/auth';
import { isObjectId, requireMember, serializePhoto } from '@/server/album/common';
import { ALBUM_PHOTO_PAGE_SIZE } from '@/constants/album';

export const dynamic = 'force-dynamic';

// 앨범 사진 목록 (촬영 시각순). ?cursor=<sortAt ISO>_<photoId> 다음부터
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 앨범 ID입니다.', 400);

    const album = await Album.findById(id).select({ date: 1 }).lean<IAlbum>();
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);

    const filter: Record<string, unknown> = { albumId: id };
    const cursor = new URL(request.url).searchParams.get('cursor');
    if (cursor) {
      const [sortAtRaw, lastId] = cursor.split('_');
      const sortAt = new Date(sortAtRaw);
      if (Number.isNaN(sortAt.getTime()) || !isObjectId(lastId)) return jsonError('잘못된 cursor입니다.', 400);
      filter.$or = [{ sortAt: { $gt: sortAt } }, { sortAt, _id: { $gt: lastId } }];
    }

    const photos = await Photo.find(filter)
      .sort({ sortAt: 1, _id: 1 })
      .limit(ALBUM_PHOTO_PAGE_SIZE + 1)
      .lean<IPhoto[]>();
    const hasMore = photos.length > ALBUM_PHOTO_PAGE_SIZE;
    const page = photos.slice(0, ALBUM_PHOTO_PAGE_SIZE);
    const last = page.at(-1);

    return NextResponse.json({
      success: true,
      data: {
        photos: await Promise.all(page.map((photo) => serializePhoto(photo, album.date))),
        nextCursor: hasMore && last ? `${last.sortAt.toISOString()}_${last._id}` : null
      }
    });
  } catch (error: any) {
    console.error('사진 목록 조회 오류:', error);
    return jsonError(error.message || '사진 목록 조회 중 오류가 발생했습니다.', 500);
  }
}
