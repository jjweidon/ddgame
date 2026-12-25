import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import PhotoComment, { IPhotoComment } from '@/models/PhotoComment';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, parseCommentContent, recalcCommentCount, serializeComment } from '@/server/album/common';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

/** 로그인·쓰기 제한·본인 코멘트인지까지 확인 */
async function requireOwnComment(params: Params['params'], action: '수정' | '삭제') {
  await dbConnect();
  const auth = await requireMember();
  if ('response' in auth) return auth;
  const limited = await enforceWriteRateLimit(auth.me);
  if (limited) return { response: limited };
  const { id } = await params;
  if (!isObjectId(id)) return { response: jsonError('유효하지 않은 코멘트 ID입니다.', 400) };

  const comment = await PhotoComment.findById(id).lean<IPhotoComment>();
  if (!comment) return { response: jsonError('지워진 코멘트예요.', 404) };
  if (comment.author !== auth.me) {
    return { response: jsonError(`본인이 쓴 코멘트만 ${action}할 수 있습니다.`, 403) };
  }
  return { comment };
}

export async function PATCH(request: Request, { params }: Params) {
  try {
    const own = await requireOwnComment(params, '수정');
    if ('response' in own) return own.response;
    const parsed = parseCommentContent(await request.json().catch(() => null));
    if ('error' in parsed) return jsonError(parsed.error, 400);

    if (parsed.content === own.comment.content) {
      return NextResponse.json({ success: true, data: { comment: serializeComment(own.comment) } });
    }
    const updated = await PhotoComment.findByIdAndUpdate(
      own.comment._id,
      { $set: { content: parsed.content, editedAt: new Date() } },
      { new: true }
    ).lean<IPhotoComment>();
    if (!updated) return jsonError('지워진 코멘트예요.', 404);
    return NextResponse.json({ success: true, data: { comment: serializeComment(updated) } });
  } catch (error: any) {
    console.error('코멘트 수정 오류:', error);
    return jsonError(error.message || '코멘트 수정 중 오류가 발생했습니다.', 500);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  try {
    const own = await requireOwnComment(params, '삭제');
    if ('response' in own) return own.response;
    await PhotoComment.deleteOne({ _id: own.comment._id });
    const commentCount = (await recalcCommentCount(own.comment.photoId)) ?? 0;
    return NextResponse.json({ success: true, data: { commentCount } });
  } catch (error: any) {
    console.error('코멘트 삭제 오류:', error);
    return jsonError(error.message || '코멘트 삭제 중 오류가 발생했습니다.', 500);
  }
}
