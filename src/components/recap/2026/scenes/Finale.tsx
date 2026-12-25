'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRecap } from '../context';
import { scoreGuesses } from '../format';
import { Button, GoldBurst } from '../kit';
import { getSound, vibrate } from '../sound';
import styles from '../recap.module.css';

type CardState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; file: File; url: string };

export function Finale() {
  const { story, viewer, guesses, reduced, restart, announce } = useRecap();
  const [showCard, setShowCard] = useState(false);
  const [burst, setBurst] = useState(0);
  const [card, setCard] = useState<CardState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [shareError, setShareError] = useState(false);
  const { asked, hits } = useMemo(() => scoreGuesses(story, guesses), [story, guesses]);

  useEffect(() => {
    announce('시퀀스! 다섯 칩이 이어졌습니다.');
    const boom = window.setTimeout(() => {
      getSound().fanfare();
      vibrate([30, 40, 60]);
      setBurst(1);
    }, reduced ? 0 : 900);
    const next = window.setTimeout(() => setShowCard(true), reduced ? 1200 : 3200);
    return () => {
      window.clearTimeout(boom);
      window.clearTimeout(next);
    };
  }, [announce, reduced]);

  // 공유 창은 탭한 순간에만 열 수 있어서 이미지를 미리 받아 둔다
  useEffect(() => {
    const controller = new AbortController();
    let url = '';
    const load = async () => {
      setCard({ status: 'loading' });
      try {
        const query = new URLSearchParams({ player: viewer, hits: String(hits), asked: String(asked) });
        const response = await fetch(`/api/sequence/recap/${story.year}/card?${query}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`카드 응답 ${response.status}`);
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setCard({ status: 'ready', url, file: new File([blob], `sequence-recap-${story.year}.png`, { type: 'image/png' }) });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('공유 카드 불러오기 오류:', error);
        setCard({ status: 'error' });
      }
    };
    void load();
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [viewer, hits, asked, story.year, attempt]);

  const save = () => {
    if (card.status !== 'ready') return;
    const link = document.createElement('a');
    link.href = card.url;
    link.download = card.file.name;
    link.click();
  };

  const share = async () => {
    if (card.status !== 'ready') return;
    const data = { files: [card.file] };
    if (!navigator.canShare?.(data)) return save();
    try {
      setShareError(false);
      await navigator.share(data);
    } catch (error) {
      // 공유 창을 그냥 닫은 경우는 오류가 아니다
      if ((error as Error).name !== 'AbortError') setShareError(true);
    }
  };

  if (!showCard) {
    return (
      <section className={styles.sequence} onClick={() => setShowCard(true)}>
        <GoldBurst trigger={burst} />
        <h2 className={styles.sequenceWord}>SEQUENCE!</h2>
      </section>
    );
  }

  return (
    <section className={styles.scene}>
      <header className={styles.sceneHead}>
        <h2 className={styles.title}>{asked > 0 ? `예측 ${asked}개 중 ${hits}개 적중` : '올해도 잘 놀았다'}</h2>
        <p className={styles.note}>
          {shareError ? '공유하지 못했어요. 저장해서 보내 주세요' : '2026년을 한 장으로 남겨 두세요'}
        </p>
      </header>
      <div className={styles.sceneBody}>
        <div className={styles.shareCard}>
          {card.status === 'ready' && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.url} alt="2026 시퀀스 요약 카드" />
          )}
          {card.status === 'loading' && <p>카드 만드는 중</p>}
          {card.status === 'error' && (
            <p>
              카드를 만들지 못했어요
              <Button quiet onClick={() => setAttempt(attempt + 1)}>
                다시 만들기
              </Button>
            </p>
          )}
        </div>
      </div>
      <footer className={styles.actions}>
        <div className={styles.actionRow}>
          <Button onClick={share} disabled={card.status !== 'ready'}>
            공유
          </Button>
          <Button onClick={save} disabled={card.status !== 'ready'}>
            저장
          </Button>
        </div>
        <button type="button" className={styles.textButton} onClick={restart}>
          처음부터 다시 보기
        </button>
      </footer>
    </section>
  );
}
