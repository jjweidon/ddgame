'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';

const readPhotoId = () => new URLSearchParams(window.location.search).get('photo');
const albumUrl = () => window.location.pathname;
const photoUrl = (photoId: string) => `${window.location.pathname}?photo=${photoId}`;

/**
 * 뷰어에 열린 사진 ID와 주소(?photo=)를 맞춘다.
 * 뷰어는 항상 앨범 주소 위에 쌓인 기록 하나라서, 뒤로 가기는 앨범이 아니라 뷰어를 닫는다.
 */
export function useViewerPhoto() {
  const searchParams = useSearchParams();
  const [photoId, setPhotoId] = useState<string | null>(() => searchParams.get('photo'));

  useEffect(() => {
    const onPopState = () => setPhotoId(readPhotoId());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const open = useCallback((id: string) => {
    window.history.pushState({ albumViewer: true }, '', photoUrl(id));
    setPhotoId(id);
  }, []);

  /** 사진을 넘길 때는 기록을 쌓지 않는다 */
  const move = useCallback((id: string) => {
    window.history.replaceState({ albumViewer: true }, '', photoUrl(id));
    setPhotoId(id);
  }, []);

  const close = useCallback(() => {
    if (window.history.state?.albumViewer) window.history.back();
    else window.history.replaceState(null, '', albumUrl());
    setPhotoId(null);
  }, []);

  /** 링크로 바로 들어왔으면 앨범 기록을 아래에 깔아 뒤로 가기가 앨범으로 가게 한다 */
  const seedHistory = useCallback(() => {
    const id = readPhotoId();
    if (!id || window.history.state?.albumViewer) return;
    window.history.replaceState(null, '', albumUrl());
    window.history.pushState({ albumViewer: true }, '', photoUrl(id));
  }, []);

  return { photoId, open, move, close, seedHistory };
}
