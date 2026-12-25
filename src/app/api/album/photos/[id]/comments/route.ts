import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Photo, { IPhoto } from '@/models/Photo';
import PhotoComment, { IPhotoComment } from '@/models/PhotoComment';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, parseCommentContent, recalcCommentCount, serializeComment } from '@/server/album/common';
import { PHOTO_COMMENT_LIMIT } from '@/constants/album';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

// 코멘트 전체 (오래된 순)
export async function GET(_request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 사진 ID입니다.', 400);
    if (!(await Photo.exists({ _id: id }))) return jsonError('지워진 사진이에요.', 404);

    const comments = await PhotoComment.find({ photoId: id }).sort({ createdAt: 1, _id: 1 }).lean<IPhotoComment[]>();
    return NextResponse.json({ success: true, data: { comments: comments.map(serializeComment) } });
  } catch (error: any) {
    console.error('코멘트 조회 오류:', error);
    return jsonError(error.message || '코멘트 조회 중 오류가 발생했습니다.', 500);
  }
}

// 코멘트 쓰기
export async function POST(request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 사진 ID입니다.', 400);
    const parsed = parseCommentContent(await request.json().catch(() => null));
    if ('error' in parsed) return jsonError(parsed.error, 400);

    const photo = await Photo.findById(id).select({ albumId: 1 }).lean<IPhoto>();
    if (!photo) return jsonError('지워진 사진이에요.', 404);
    if ((await PhotoComment.countDocuments({ photoId: id })) >= PHOTO_COMMENT_LIMIT) {
      return jsonError(`코멘트는 사진 한 장에 ${PHOTO_COMMENT_LIMIT}개까지 달 수 있습니다.`, 409);
    }

    const comment = await PhotoComment.create({
      photoId: id,
      albumId: photo.albumId,
      author: auth.me,
      content: parsed.content
    });
    const commentCount = await recalcCommentCount(id);
    if (commentCount === null) {
      // 쓰는 사이에 사진이 지워졌으면 주인 없는 코멘트를 남기지 않는다
      await PhotoComment.deleteOne({ _id: comment._id });
      return jsonError('지워진 사진이에요.', 404);
    }
    return NextResponse.json(
      { success: true, data: { comment: serializeComment(comment.toObject()), commentCount } },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('코멘트 등록 오류:', error);
    return jsonError(error.message || '코멘트 등록 중 오류가 발생했습니다.', 500);
  }
}
