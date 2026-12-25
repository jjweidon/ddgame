'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';
import { Player } from '@/utils/recap2026/types';
import { loadCard } from '../card';
import { cardStats } from '../cardStats';
import { useRecap } from '../context';
import { nameOf, oneDecimal } from '../format';
import { useTilt } from '../hooks';
import { Button, Chip, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

function TitleCard({ player, flipped, onFlip }: { player: Player; flipped: boolean; onFlip: () => void }) {
  const { story, reduced } = useRecap();
  const ref = useRef<HTMLButtonElement>(null);
  const tilt = useTilt(ref, !reduced);
  const title = story.titles[player];
  const stats = cardStats(story, player);

  return (
    <button
      ref={ref}
      type="button"
      className={cx(styles.meCard, flipped && styles.meCardFlipped)}
      style={{ '--chip': CHIPS[player].color } as CSSProperties}
      aria-label={flipped ? `${nameOf(player)} 카드, 다시 뒤집기` : `${nameOf(player)} 카드 뒤집어 칭호 보기`}
      onClick={onFlip}
      {...tilt}
    >
      <span className={styles.meInner}>
        <span className={styles.meFront}>
          <span className={styles.meCorner}>{nameOf(player)}</span>
          <Chip player={player} size="62%" />
          <span className={cx(styles.meCorner, styles.meCornerEnd)}>{nameOf(player)}</span>
          <span className={styles.holo} />
        </span>
        <span className={styles.meBack}>
          <span className={styles.meBand}>
            <Chip player={player} size="30px" />
            <span className={styles.meBandName}>{nameOf(player)}</span>
            <span className={styles.meBandYear}>SEQUENCE {story.year}</span>
          </span>
          <strong className={styles.meTitle}>{title.name}</strong>
          <span className={styles.meReason}>{title.reason}</span>
          <span className={styles.meHero}>
            <span className={styles.meRate}>
              {stats.winrate}
              <small>승률</small>
            </span>
            <span className={styles.meFacts}>
              <b>최종 {stats.rank}</b>
              <span>{stats.record}</span>
              <span>{stats.versus}</span>
            </span>
          </span>
          <span className={styles.mePairs}>
            {stats.pairs.map(([good, bad]) => (
              <span key={good.label} className={styles.mePair}>
                {[good, bad].map((stat, index) => (
                  <span key={stat.label} className={cx(styles.meStat, index === 1 && styles.meStatBad)}>
                    <span className={styles.meStatLabel}>
                      <i aria-hidden="true">{index === 0 ? '▲' : '▼'}</i>
                      {stat.label}
                    </span>
                    <b>{stat.value}</b>
                    <span className={styles.meStatDetail}>{stat.detail || '\u00A0'}</span>
                  </span>
                ))}
              </span>
            ))}
          </span>
          <span className={styles.holo} />
        </span>
      </span>
    </button>
  );
}

export function Me() {
  const { story, viewer: player, complete, announce } = useRecap();
  const [flipped, setFlipped] = useState(false);

  // 피날레의 공유 카드를 지금 미리 만들어 둔다
  useEffect(() => {
    loadCard(story.year, player).catch(() => {});
  }, [story.year, player]);

  const flip = () => {
    getSound().card();
    vibrate(10);
    if (!flipped) {
      const me = story.perPlayer[player];
      announce(
        `${nameOf(player)}의 칭호는 ${story.titles[player].name}. ${story.titles[player].reason}. 승률 ${oneDecimal(me.winrate)}퍼센트, 최장 ${me.winStreak}연승.`
      );
    }
    setFlipped(!flipped);
  };

  return (
    <Scene
      title={flipped ? `${nameOf(player)}의 2026` : `${nameOf(player)}의 칭호는?`}
      note={flipped ? '카드를 손가락으로 문질러 보세요' : '카드를 눌러서 뒤집어 보세요'}
      done={flipped}
      actions={flipped ? <Button onClick={complete}>마지막 칩 놓기</Button> : <Button onClick={flip}>뒤집기</Button>}
    >
      <TitleCard player={player} flipped={flipped} onFlip={flip} />
    </Scene>
  );
}
