import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import { jsonError, requireMember } from '@/server/auth';
import { getFilmPhotos } from '@/server/album/film';

export const dynamic = 'force-dynamic';

// 첫 화면 필름 띠: 전체 사진 중 무작위
export async function GET() {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    return NextResponse.json({ success: true, data: { photos: await getFilmPhotos() } });
  } catch (error: any) {
    console.error('필름 사진 조회 오류:', error);
    return jsonError(error.message || '필름 사진 조회 중 오류가 발생했습니다.', 500);
  }
}
