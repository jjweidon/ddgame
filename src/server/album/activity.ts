import Album, { IAlbum } from '@/models/Album';
import AlbumSeen, { IAlbumSeen } from '@/models/AlbumSeen';
import Photo, { IPhoto, IPhotoReaction } from '@/models/Photo';
import PhotoComment, { IPhotoComment } from '@/models/PhotoComment';
import { PlayerCode } from '@/models/Game';
import { photoKey, signView } from '@/server/album/storage';
import { ALBUM_ACTIVITY_DAYS, ALBUM_ACTIVITY_LIMIT, LEGACY_REACTIONS } from '@/constants/album';

type RawItem = {
  type: 'photos' | 'comment' | 'reaction';
  id: string;
  player: PlayerCode;
  albumId: string;
  photoId: string;
  at: Date;
  count?: number;
  content?: string;
  kind?: string;
};

/** 최근 소식 (내가 한 일 제외, 최신순). 사진 추가는 올린 사람 + 앨범 + 날짜(KST)로 묶는다 */
export async function getActivity(me: PlayerCode) {
  const since = new Date(Date.now() - ALBUM_ACTIVITY_DAYS * 24 * 60 * 60 * 1000);

  const [uploads, comments, reactions, seen] = await Promise.all([
    Photo.aggregate<{ _id: { player: PlayerCode; albumId: unknown; day: string }; count: number; at: Date; photoId: unknown }>([
      { $match: { createdAt: { $gte: since }, uploader: { $ne: me } } },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: {
            player: '$uploader',
            albumId: '$albumId',
            day: { $dateToString: { date: '$createdAt', format: '%Y-%m-%d', timezone: 'Asia/Seoul' } }
          },
          count: { $sum: 1 },
          at: { $first: '$createdAt' },
          photoId: { $first: '$_id' }
        }
      },
      { $sort: { at: -1 } },
      { $limit: ALBUM_ACTIVITY_LIMIT }
    ]),
    PhotoComment.find({ createdAt: { $gte: since }, author: { $ne: me } })
      .sort({ createdAt: -1 })
      .limit(ALBUM_ACTIVITY_LIMIT)
      .lean<IPhotoComment[]>(),
    Photo.aggregate<{ _id: unknown; albumId: unknown; reactions: IPhotoReaction }>([
      { $match: { 'reactions.at': { $gte: since } } },
      { $project: { albumId: 1, reactions: 1 } },
      { $unwind: '$reactions' },
      { $match: { 'reactions.at': { $gte: since }, 'reactions.player': { $ne: me } } },
      { $sort: { 'reactions.at': -1 } },
      { $limit: ALBUM_ACTIVITY_LIMIT }
    ]),
    AlbumSeen.findOne({ player: me }).lean<IAlbumSeen>()
  ]);

  const raw: RawItem[] = [
    ...uploads.map((u) => ({
      type: 'photos' as const,
      id: `photos-${u._id.player}-${u._id.albumId}-${u._id.day}`,
      player: u._id.player,
      albumId: String(u._id.albumId),
      photoId: String(u.photoId),
      at: u.at,
      count: u.count
    })),
    ...comments.map((c) => ({
      type: 'comment' as const,
      id: `comment-${c._id}`,
      player: c.author,
      albumId: String(c.albumId),
      photoId: String(c.photoId),
      at: c.createdAt,
      content: c.content
    })),
    ...reactions.map((r) => ({
      type: 'reaction' as const,
      id: `reaction-${r._id}-${r.reactions.player}`,
      player: r.reactions.player,
      albumId: String(r.albumId),
      photoId: String(r._id),
      at: r.reactions.at,
      kind: LEGACY_REACTIONS[r.reactions.kind] ?? r.reactions.kind
    }))
  ];
  raw.sort((a, b) => b.at.getTime() - a.at.getTime());
  const latest = raw.slice(0, ALBUM_ACTIVITY_LIMIT);

  const [albums, photos] = await Promise.all([
    Album.find({ _id: { $in: latest.map((i) => i.albumId) } }).select({ title: 1 }).lean<IAlbum[]>(),
    Photo.find({ _id: { $in: latest.map((i) => i.photoId) } }).select({ title: 1 }).lean<IPhoto[]>()
  ]);
  const albumTitles = new Map(albums.map((a) => [String(a._id), a.title]));
  const photoTitles = new Map(photos.map((p) => [String(p._id), p.title ?? '']));

  const items = await Promise.all(
    latest
      .filter((item) => albumTitles.has(item.albumId) && photoTitles.has(item.photoId))
      .map(async (item) => ({
        ...item,
        albumTitle: albumTitles.get(item.albumId)!,
        photoTitle: photoTitles.get(item.photoId)!,
        thumbUrl: await signView(photoKey(item.albumId, item.photoId, 'thumb')),
        unread: !seen || item.at > seen.seenAt
      }))
  );
  return { items, unreadCount: items.filter((item) => item.unread).length };
}
