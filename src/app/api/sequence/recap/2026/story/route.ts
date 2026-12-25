import { NextResponse } from 'next/server';
import { loadStory2026 } from '@/server/recap2026';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// GET: 2026 Recap 장면별 데이터 제공
export async function GET() {
  try {
    const story = await loadStory2026();
    if (!story) {
      return NextResponse.json(
        { success: false, error: '2026년 게임 데이터가 없습니다.' },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: story });
  } catch (error) {
    console.error('2026 Recap 데이터 조회 오류:', error);
    return NextResponse.json(
      { success: false, error: 'Recap 데이터를 조회하는 중 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
