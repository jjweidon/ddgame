import { NextResponse } from 'next/server';
import mongoose from 'mongoose';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import { jsonError, requireMember } from '@/server/auth';
import { isObjectId, serializeAlbum, serializePhoto } from '@/server/album/common';
import { yearsAgoAroundToday } from '@/utils/albumMemory';
import { getKstToday } from '@/components/album/shared';
import { ALBUM_MEMORY_MIN_PHOTOS } from '@/constants/album';

export const dynamic = 'force-dynamic';

// 다시 보기: 지난해 이맘때 앨범. 없으면 아무 사진 한 장 (?exclude=<photoId>는 방금 본 사진 빼기)
export async function GET(request: Request) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;

    const total = await Photo.estimatedDocumentCount();
    if (total < ALBUM_MEMORY_MIN_PHOTOS) {
      return NextResponse.json({ success: true, data: { onThisDay: [], random: null } });
    }

    const today = getKstToday();
    const albums = await Album.find({ photoCount: { $gt: 0 } }).sort({ date: -1 }).lean<IAlbum[]>();
    const matches = albums.flatMap((album) => {
      const yearsAgo = yearsAgoAroundToday(album.date, today);
      return yearsAgo === null ? [] : [{ album, yearsAgo }];
    });
    if (matches.length > 0) {
      const onThisDay = await Promise.all(
        matches.map(async ({ album, yearsAgo }) => ({ yearsAgo, album: await serializeAlbum(album) }))
      );
      return NextResponse.json({ success: true, data: { onThisDay, random: null } });
    }

    const exclude = new URL(request.url).searchParams.get('exclude');
    const [photo] = await Photo.aggregate<IPhoto>([
      ...(isObjectId(exclude) ? [{ $match: { _id: { $ne: new mongoose.Types.ObjectId(exclude) } } }] : []),
      { $sample: { size: 1 } }
    ]);
    const album = photo && albums.find((a) => String(a._id) === String(photo.albumId));
    const random = album
      ? { photo: await serializePhoto(photo, album.date), album: { _id: String(album._id), title: album.title, date: album.date } }
      : null;
    return NextResponse.json({ success: true, data: { onThisDay: [], random } });
  } catch (error: any) {
    console.error('다시 보기 조회 오류:', error);
    return jsonError(error.message || '다시 보기 조회 중 오류가 발생했습니다.', 500);
  }
}
