import Album, { IAlbum } from '@/models/Album';
import Photo, { IPhoto } from '@/models/Photo';
import { photoKey, signView } from '@/server/album/storage';
import { ALBUM_FILM_MIN_PHOTOS, ALBUM_FILM_PHOTOS } from '@/constants/album';

/** 필름 띠에 흘릴 무작위 사진. 너무 적으면 빈 목록 */
export async function getFilmPhotos() {
  const sampled = await Photo.aggregate<IPhoto>([
    { $sample: { size: ALBUM_FILM_PHOTOS } },
    { $project: { albumId: 1, title: 1 } }
  ]);
  const albums = await Album.find({ _id: { $in: sampled.map((p) => p.albumId) } }).select({ _id: 1 }).lean<IAlbum[]>();
  const albumIds = new Set(albums.map((a) => String(a._id)));
  // $sample은 드물게 같은 문서를 두 번 준다
  const photos = [...new Map(sampled.map((p) => [String(p._id), p])).values()].filter((p) =>
    albumIds.has(String(p.albumId))
  );
  if (photos.length < ALBUM_FILM_MIN_PHOTOS) return [];

  return Promise.all(
    photos.map(async (photo) => {
      const albumId = String(photo.albumId);
      const photoId = String(photo._id);
      return {
        _id: photoId,
        albumId,
        title: photo.title ?? '',
        thumbUrl: await signView(photoKey(albumId, photoId, 'thumb'))
      };
    })
  );
}
