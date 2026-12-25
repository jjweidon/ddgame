import { NextResponse } from 'next/server';
import dbConnect from '@/lib/mongodb';
import Album, { IAlbum } from '@/models/Album';
import Photo from '@/models/Photo';
import { jsonError } from '@/server/insung/auth';
import { enforceWriteRateLimit } from '@/server/insung/rateLimit';
import { isObjectId, parseAlbumFields, requireMember, serializeAlbum } from '@/server/album/common';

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
    return NextResponse.json({ success: true, data: { album: await serializeAlbum(album) } });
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
    const { description, ...rest } = parsed.fields;
    const updated = await Album.findByIdAndUpdate(
      id,
      description ? { $set: { ...rest, description } } : { $set: rest, $unset: { description: 1 } },
      { new: true }
    ).lean<IAlbum>();
    return NextResponse.json({ success: true, data: { album: await serializeAlbum(updated!) } });
  } catch (error: any) {
    console.error('앨범 수정 오류:', error);
    return jsonError(error.message || '앨범 수정 중 오류가 발생했습니다.', 500);
  }
}

// 앨범 삭제: 만든 사람만, 사진이 하나도 없을 때만
export async function DELETE(_request: Request, { params }: Params) {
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
    if (album.createdBy !== auth.me) return jsonError('앨범을 만든 사람만 삭제할 수 있습니다.', 403);
    if (await Photo.exists({ albumId: id })) return jsonError('사진이 남아 있는 앨범은 삭제할 수 없습니다.', 409);

    await Album.deleteOne({ _id: id });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('앨범 삭제 오류:', error);
    return jsonError(error.message || '앨범 삭제 중 오류가 발생했습니다.', 500);
  }
}
