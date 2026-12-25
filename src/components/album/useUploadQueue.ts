'use client';

import { useCallback, useRef, useState } from 'react';
import { resizePhoto } from '@/utils/albumImage';
import { ALBUM_MAX_FILES_PER_BATCH, ALBUM_MAX_SOURCE_BYTES } from '@/constants/album';
import { api, Photo } from '@/components/album/shared';

export type UploadStatus = 'waiting' | 'working' | 'done' | 'error';
export type UploadItem = { key: string; file: File; status: UploadStatus; error?: string };

const URL_CHUNK = 9; // 업로드 URL은 5분짜리라 조금씩 받아 쓴다
const CONCURRENCY = 3;

const isImageFile = (file: File) => file.type.startsWith('image/') || /\.(heic|heif)$/i.test(file.name);

async function putBlob(url: string, blob: Blob) {
  const response = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: blob });
  if (!response.ok) throw new Error(`저장소 업로드 실패 (${response.status})`);
}

/**
 * 고른 사진을 리사이즈 → R2에 직접 PUT → 서버에 등록 순서로 3장씩 동시에 올린다.
 * 실패한 사진만 다시 시도할 수 있다.
 */
export function useUploadQueue(albumId: string, onUploaded: (photo: Photo) => void) {
  const [items, setItems] = useState<UploadItem[]>([]);
  const itemsRef = useRef<UploadItem[]>([]);
  const running = useRef(false);
  const seq = useRef(0);

  const setAll = (next: UploadItem[]) => {
    itemsRef.current = next;
    setItems(next);
  };
  const patch = (key: string, change: Partial<UploadItem>) =>
    setAll(itemsRef.current.map((item) => (item.key === key ? { ...item, ...change } : item)));

  const processOne = useCallback(
    async (item: UploadItem, target: { photoId: string; displayUrl: string; thumbUrl: string }) => {
      patch(item.key, { status: 'working', error: undefined });
      try {
        const resized = await resizePhoto(item.file);
        await Promise.all([putBlob(target.displayUrl, resized.display), putBlob(target.thumbUrl, resized.thumb)]);
        const result = await api<{ photo: Photo }>('/api/album/photos', {
          method: 'POST',
          body: JSON.stringify({
            albumId,
            photoId: target.photoId,
            width: resized.width,
            height: resized.height,
            takenAt: resized.takenAt
          })
        });
        if (!result.ok || !result.data) throw new Error(result.error || '사진 등록에 실패했습니다.');
        patch(item.key, { status: 'done' });
        onUploaded(result.data.photo);
      } catch (error: any) {
        patch(item.key, { status: 'error', error: error?.message || '업로드 실패' });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [albumId, onUploaded]
  );

  const run = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    try {
      for (;;) {
        const chunk = itemsRef.current.filter((item) => item.status === 'waiting').slice(0, URL_CHUNK);
        if (chunk.length === 0) break;
        chunk.forEach((item) => patch(item.key, { status: 'working' }));

        const result = await api<{ uploads: Array<{ photoId: string; displayUrl: string; thumbUrl: string }> }>(
          '/api/album/uploads',
          { method: 'POST', body: JSON.stringify({ albumId, count: chunk.length }) }
        );
        if (!result.ok || !result.data) {
          const message = result.error || '업로드를 준비하지 못했습니다.';
          // 이번 묶음과 남은 대기 사진을 모두 실패로 돌려 멈춘다 (한도 초과 등)
          setAll(
            itemsRef.current.map((item) =>
              item.status === 'waiting' || chunk.some((c) => c.key === item.key)
                ? { ...item, status: 'error', error: message }
                : item
            )
          );
          break;
        }

        const targets = result.data.uploads;
        let next = 0;
        await Promise.all(
          Array.from({ length: Math.min(CONCURRENCY, chunk.length) }, async () => {
            while (next < chunk.length) {
              const index = next++;
              await processOne(chunk[index], targets[index]);
            }
          })
        );
      }
    } finally {
      running.current = false;
    }
  }, [albumId, processOne]);

  /** 사진 추가. 거절된 파일 수와 이유를 돌려준다 */
  const enqueue = (files: File[]): string | null => {
    const accepted: UploadItem[] = [];
    let rejected = 0;
    for (const file of files.slice(0, ALBUM_MAX_FILES_PER_BATCH)) {
      if (!isImageFile(file) || file.size > ALBUM_MAX_SOURCE_BYTES) {
        rejected++;
        continue;
      }
      accepted.push({ key: `u${seq.current++}`, file, status: 'waiting' });
    }
    const pruned = itemsRef.current.filter((item) => item.status !== 'done');
    setAll([...pruned, ...accepted]);
    run();

    const notes: string[] = [];
    if (files.length > ALBUM_MAX_FILES_PER_BATCH) notes.push(`한 번에 ${ALBUM_MAX_FILES_PER_BATCH}장까지만 올렸어요.`);
    if (rejected > 0) notes.push(`이미지가 아니거나 25MB를 넘는 파일 ${rejected}개는 뺐어요.`);
    return notes.length ? notes.join(' ') : null;
  };

  const retryFailed = () => {
    setAll(itemsRef.current.map((item) => (item.status === 'error' ? { ...item, status: 'waiting', error: undefined } : item)));
    run();
  };

  const clear = () => setAll(itemsRef.current.filter((item) => item.status === 'waiting' || item.status === 'working'));

  const counts = {
    total: items.length,
    done: items.filter((i) => i.status === 'done').length,
    failed: items.filter((i) => i.status === 'error').length,
    active: items.filter((i) => i.status === 'waiting' || i.status === 'working').length
  };

  return { items, counts, enqueue, retryFailed, clear };
}
