'use client';

import { useEffect, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player } from '@/utils/recap2026/types';
import { Viewer } from '../context';
import { nameOf } from '../format';
import { Button, Chip, cx } from '../kit';
import { getSound } from '../sound';
import styles from '../recap.module.css';

interface Props {
  /** 지난번에 고른 사람 */
  remembered: Viewer | null;
  finished: boolean;
  reduced: boolean;
  onEnter: (viewer: Viewer) => void;
  onResume: () => void;
  onForget: () => void;
}

export function Opening({ remembered, finished, reduced, onEnter, onResume, onForget }: Props) {
  const [flipped, setFlipped] = useState<Player | null>(null);

  useEffect(() => {
    if (!flipped) return;
    const timer = window.setTimeout(() => onEnter(flipped), reduced ? 500 : 1300);
    return () => window.clearTimeout(timer);
  }, [flipped, reduced, onEnter]);

  const wake = () => {
    const sound = getSound();
    sound.unlock();
    sound.startAmbient();
    sound.card();
  };

  if (remembered) {
    const label = remembered === 'guest' ? '구경' : nameOf(remembered);
    return (
      <section className={cx(styles.scene, styles.opening)}>
        <header className={styles.sceneHead}>
          <h1 className={styles.openingTitle}>다시 왔네요</h1>
        </header>
        <div className={styles.sceneBody}>
          {remembered !== 'guest' && <Chip player={remembered} size="44cqw" />}
          <p className={styles.lead}>{remembered === 'guest' ? '구경 모드로 보고 있었어요' : `${label}의 2026`}</p>
        </div>
        <footer className={styles.actions}>
          <Button
            onClick={() => {
              wake();
              onResume();
            }}
          >
            {finished ? '결과 다시 보기' : '이어서 보기'}
          </Button>
          <button type="button" className={styles.textButton} onClick={onForget}>
            다른 사람으로 바꾸기
          </button>
        </footer>
      </section>
    );
  }

  return (
    <section className={cx(styles.scene, styles.opening)}>
      <header className={styles.sceneHead}>
        <h1 className={styles.openingTitle}>누구세요?</h1>
        <p className={styles.note}>내 카드를 뒤집어 자리에 앉으세요</p>
      </header>
      <div className={styles.sceneBody}>
        <div className={styles.hand}>
          {RECAP_PLAYERS.map((player) => (
            <button
              key={player}
              type="button"
              className={cx(styles.handCard, flipped === player && styles.handCardFlipped)}
              disabled={flipped !== null}
              aria-label={`${nameOf(player)} 카드 뒤집기`}
              onClick={() => {
                wake();
                setFlipped(player);
              }}
            >
              <span className={styles.handInner}>
                <span className={styles.handBack}>
                  <span>{nameOf(player)}</span>
                </span>
                <span className={styles.handFront}>
                  <Chip player={player} size="60%" />
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className={styles.goal}>
          <div className={styles.goalSlots} aria-hidden="true">
            {RECAP_PLAYERS.map((player) => (
              <span key={player} />
            ))}
          </div>
          <p>한 장을 볼 때마다 칩이 하나씩. 다섯 개를 이으면 시퀀스!</p>
        </div>
      </div>
      <footer className={styles.actions}>
        <button
          type="button"
          className={styles.textButton}
          disabled={flipped !== null}
          onClick={() => {
            wake();
            onEnter('guest');
          }}
        >
          구경만 할게요
        </button>
      </footer>
    </section>
  );
}
