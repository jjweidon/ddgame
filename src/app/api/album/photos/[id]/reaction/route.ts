import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Photo, { IPhoto } from '@/models/Photo';
import { PlayerCode } from '@/models/Game';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, serializeReactions } from '@/server/album/common';
import { LEGACY_REACTIONS } from '@/constants/album';
import { parseEmoji } from '@/utils/emoji';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/**
 * 내 반응을 바꾸는 업데이트 (kind가 null이면 취소).
 * 읽고 나서 쓰면 두 명이 동시에 누를 때 하나가 사라지므로 DB 안에서 한 번에 계산한다.
 */
function reactionUpdate(me: PlayerCode, kind: string | null) {
  const current = { $ifNull: ['$reactions', []] };
  const others = { $filter: { input: current, as: 'r', cond: { $ne: ['$$r.player', me] } } };
  if (!kind) return [{ $set: { reactions: others } }];

  // 예전 도장 값(love 등)도 같은 이모지로 본다
  const aliases = [kind, ...Object.keys(LEGACY_REACTIONS).filter((old) => LEGACY_REACTIONS[old] === kind)];
  const same = {
    $filter: {
      input: current,
      as: 'r',
      cond: { $and: [{ $eq: ['$$r.player', me] }, { $in: ['$$r.kind', aliases] }] }
    }
  };
  return [
    {
      $set: {
        reactions: {
          $cond: [
            { $gt: [{ $size: same }, 0] },
            current, // 같은 반응이면 누른 시각도 그대로 둔다
            { $concatArrays: [others, [{ player: me, kind, at: new Date() }]] }
          ]
        }
      }
    }
  ];
}

async function setReaction(params: Params['params'], readKind: () => Promise<string | null | undefined>) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 사진 ID입니다.', 400);
    const kind = await readKind();
    if (kind === undefined) return jsonError('이모지 하나만 보낼 수 있습니다.', 400);

    const photo = await Photo.findOneAndUpdate({ _id: id }, reactionUpdate(auth.me, kind), { new: true })
      .select({ reactions: 1 })
      .lean<IPhoto>();
    if (!photo) return jsonError('지워진 사진이에요.', 404);
    return NextResponse.json({ success: true, data: { reactions: serializeReactions(photo.reactions) } });
  } catch (error: any) {
    console.error('사진 반응 저장 오류:', error);
    return jsonError(error.message || '반응 저장 중 오류가 발생했습니다.', 500);
  }
}

// 내 반응 지정
export async function PUT(request: Request, { params }: Params) {
  return setReaction(params, async () => {
    const body = await request.json().catch(() => null);
    return parseEmoji(body?.kind) ?? undefined;
  });
}

// 내 반응 취소
export async function DELETE(_request: Request, { params }: Params) {
  return setReaction(params, async () => null);
}
