import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import AlbumSeen from '@/models/AlbumSeen';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isDuplicateKeyError } from '@/server/insung/quotes';

export const dynamic = 'force-dynamic';

// 화면이 받은 가장 최근 소식 시각(until)까지 읽음 처리. 읽은 시각은 뒤로 가지 않는다
export async function POST(request: Request) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;

    const until = (await request.json().catch(() => null))?.until;
    const parsed = typeof until === 'string' ? new Date(until) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) return jsonError('시각이 올바르지 않습니다.', 400);
    const seenAt = new Date(Math.min(parsed.getTime(), Date.now()));

    const save = () => AlbumSeen.updateOne({ player: auth.me }, { $max: { seenAt } }, { upsert: true });
    try {
      await save();
    } catch (error) {
      // 두 기기에서 동시에 처음 열면 한쪽 upsert가 unique 충돌로 실패한다
      if (!isDuplicateKeyError(error)) throw error;
      await save();
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('새 소식 읽음 처리 오류:', error);
    return jsonError(error.message || '읽음 처리 중 오류가 발생했습니다.', 500);
  }
}
