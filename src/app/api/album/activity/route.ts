import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import { jsonError, requireMember } from '@/server/auth';
import { getActivity } from '@/server/album/activity';

export const dynamic = 'force-dynamic';

// 새 소식: 최근 30일 사진 추가·코멘트·반응
export async function GET() {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    return NextResponse.json({ success: true, data: await getActivity(auth.me) });
  } catch (error: any) {
    console.error('새 소식 조회 오류:', error);
    return jsonError(error.message || '새 소식 조회 중 오류가 발생했습니다.', 500);
  }
}
