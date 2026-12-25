import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import { jsonError } from '@/server/insung/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { parseAlbumFields, requireMember, serializeAlbum } from '@/server/album/common';

export const dynamic = 'force-dynamic';

// 앨범 목록 (모임일 최신순)
export async function GET() {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;

    const albums = await Album.find().sort({ date: -1, createdAt: -1 }).lean<IAlbum[]>();
    return NextResponse.json({ success: true, data: { albums: await Promise.all(albums.map(serializeAlbum)) } });
  } catch (error: any) {
    console.error('앨범 목록 조회 오류:', error);
    return jsonError(error.message || '앨범 목록 조회 중 오류가 발생했습니다.', 500);
  }
}

// 앨범 만들기
export async function POST(request: Request) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;

    const parsed = parseAlbumFields(await request.json().catch(() => ({})));
    if ('error' in parsed) return jsonError(parsed.error, 400);

    const album = await Album.create({ ...parsed.fields, createdBy: auth.me });
    return NextResponse.json({ success: true, data: { album: await serializeAlbum(album.toObject()) } }, { status: 201 });
  } catch (error: any) {
    console.error('앨범 생성 오류:', error);
    return jsonError(error.message || '앨범 생성 중 오류가 발생했습니다.', 500);
  }
}
