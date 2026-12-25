import dbConnect from '@/lib/mongodb';
import Game from '@/models/Game';
import Penalty from '@/models/Penalty';

// 해당 연도(한국 시간 기준)의 시퀀스 게임과 패널티를 시간순으로 조회한다
export async function loadSequenceYear(year: number) {
  await dbConnect();

  const createdAt = {
    $gte: new Date(`${year}-01-01T00:00:00+09:00`),
    $lte: new Date(`${year}-12-31T23:59:59+09:00`)
  };

  // 카탄 기록은 제외한다 (gameType이 없는 구문서는 sequence로 간주)
  const [games, penalties] = await Promise.all([
    Game.find({
      createdAt,
      $or: [{ gameType: 'sequence' }, { gameType: { $exists: false } }]
    }).sort({ createdAt: 1 }),
    Penalty.find({ createdAt }).sort({ createdAt: 1 })
  ]);

  return { games, penalties };
}
