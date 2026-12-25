import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo from '@/models/Photo';
import PhotoComment from '@/models/PhotoComment';
import { jsonError, requireMember } from '@/server/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, parseAlbumFields, serializeAlbum } from '@/server/album/common';
import { deleteObjects, photoKey } from '@/server/album/storage';

export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 앨범 ID입니다.', 400);

    const album = await Album.findById(id).lean<IAlbum>();
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);
    // 앨범을 지울 때 함께 사라지는 양을 알려 주려고 센다
    const [serialized, commentCount] = await Promise.all([
      serializeAlbum(album),
      PhotoComment.countDocuments({ albumId: id })
    ]);
    return NextResponse.json({ success: true, data: { album: serialized, commentCount } });
  } catch (error: any) {
    console.error('앨범 조회 오류:', error);
    return jsonError(error.message || '앨범 조회 중 오류가 발생했습니다.', 500);
  }
}

// 앨범 수정: 만든 사람만
export async function PATCH(request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 앨범 ID입니다.', 400);

    const album = await Album.findById(id).select({ createdBy: 1 });
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);
    if (album.createdBy !== auth.me) return jsonError('앨범을 만든 사람만 수정할 수 있습니다.', 403);

    const parsed = parseAlbumFields(await request.json().catch(() => ({})));
    if ('error' in parsed) return jsonError(parsed.error, 400);
    const updated = await Album.findByIdAndUpdate(
      id,
      { $set: parsed.fields, ...(Object.keys(parsed.unset).length > 0 && { $unset: parsed.unset }) },
      { new: true }
    ).lean<IAlbum>();
    return NextResponse.json({ success: true, data: { album: await serializeAlbum(updated!) } });
  } catch (error: any) {
    console.error('앨범 수정 오류:', error);
    return jsonError(error.message || '앨범 수정 중 오류가 발생했습니다.', 500);
  }
}

// 앨범 삭제: 만든 사람만. 사진이 있으면 본문의 confirmTitle이 앨범 제목과 같아야 한다
export async function DELETE(request: Request, { params }: Params) {
  try {
    await dbConnect();
    const auth = await requireMember();
    if ('response' in auth) return auth.response;
    const limited = await enforceWriteRateLimit(auth.me);
    if (limited) return limited;
    const { id } = await params;
    if (!isObjectId(id)) return jsonError('유효하지 않은 앨범 ID입니다.', 400);

    const album = await Album.findById(id).select({ createdBy: 1, title: 1 }).lean<IAlbum>();
    if (!album) return jsonError('앨범을 찾을 수 없습니다.', 404);
    if (album.createdBy !== auth.me) return jsonError('앨범을 만든 사람만 삭제할 수 있습니다.', 403);
    if (await Photo.exists({ albumId: id })) {
      const confirmTitle = (await request.json().catch(() => null))?.confirmTitle;
      if (typeof confirmTitle !== 'string' || confirmTitle.trim() !== album.title) {
        return jsonError('사진이 있는 앨범은 제목을 똑같이 입력해야 삭제할 수 있습니다.', 409, {
          code: 'confirm_required'
        });
      }
    }

    // 앨범을 먼저 지워야 삭제하는 동안 새 사진이 등록되지 않는다
    await Album.deleteOne({ _id: id });
    const photos = await Photo.find({ albumId: id }).select({ _id: 1 }).lean<Array<{ _id: unknown }>>();
    await Photo.deleteMany({ albumId: id });
    await PhotoComment.deleteMany({ albumId: id });
    try {
      await deleteObjects(
        photos.flatMap(({ _id }) => [photoKey(id, String(_id), 'display'), photoKey(id, String(_id), 'thumb')])
      );
    } catch (error) {
      // 화면에서는 이미 지워졌으니 성공으로 답하고, 남은 파일은 로그로 찾는다
      console.error(`앨범 ${id}의 R2 파일 삭제 실패 (사진 ${photos.length}장):`, error);
    }
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('앨범 삭제 오류:', error);
    return jsonError(error.message || '앨범 삭제 중 오류가 발생했습니다.', 500);
  }
}
