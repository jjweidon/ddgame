'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player } from '@/utils/recap2026/types';
import { loadCard } from '../card';
import { useRecap } from '../context';
import { nameOf, oneDecimal, scoreGuesses, whole } from '../format';
import { useTilt } from '../hooks';
import { Button, Chip, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

type OrientationPermission = { requestPermission?: () => Promise<'granted' | 'denied'> };

const needsTiltPermission = () =>
  typeof DeviceOrientationEvent !== 'undefined' &&
  typeof (DeviceOrientationEvent as unknown as OrientationPermission).requestPermission === 'function';

function TitleCard({ player, flipped, onFlip }: { player: Player; flipped: boolean; onFlip: () => void }) {
  const { story, reduced } = useRecap();
  const ref = useRef<HTMLButtonElement>(null);
  const tilt = useTilt(ref, !reduced);
  const me = story.perPlayer[player];
  const title = story.titles[player];
  const change = me.prev ? me.winrate - me.prev.winrate : null;
  const rows: Array<[string, string]> = [
    [
      '승률',
      `${oneDecimal(me.winrate)}%${change === null ? '' : ` (작년보다 ${change >= 0 ? '+' : '−'}${oneDecimal(Math.abs(change))}%p)`}`
    ],
    ...(me.partner
      ? [['최고의 파트너', `${nameOf(me.partner.player)}, 함께 ${whole(me.partner.winrate)}%`] as [string, string]]
      : []),
    ...(me.nemesis
      ? [['가장 어려운 상대', `${nameOf(me.nemesis.player)}, 만나면 ${whole(me.nemesis.winrate)}%`] as [string, string]]
      : []),
    ['최장 연승', `${me.winStreak}연승`]
  ];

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
          <span className={styles.meName}>
            <Chip player={player} size="32px" />
            {nameOf(player)}
          </span>
          <strong className={styles.meTitle}>{title.name}</strong>
          <span className={styles.meReason}>{title.reason}</span>
          <span className={styles.meRows}>
            {rows.map(([label, value]) => (
              <span key={label}>
                <span>{label}</span>
                <b>{value}</b>
              </span>
            ))}
          </span>
          <span className={styles.meSerial}>
            {story.year} · {RECAP_PLAYERS.indexOf(player) + 1}/{RECAP_PLAYERS.length}
          </span>
          <span className={styles.holo} />
        </span>
      </span>
    </button>
  );
}

export function Me() {
  const { story, viewer, guesses, complete, announce } = useRecap();

  // 예측은 4장까지 끝났으므로 피날레의 공유 카드를 지금 미리 만들어 둔다
  useEffect(() => {
    const { asked, hits } = scoreGuesses(story, guesses);
    loadCard(story.year, viewer, hits, asked).catch(() => {});
  }, [story, viewer, guesses]);
  const cards: Player[] = viewer === 'guest' ? RECAP_PLAYERS : [viewer];
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [askTilt, setAskTilt] = useState(false);
  const player = cards[index];
  const isLast = index === cards.length - 1;

  useEffect(() => setAskTilt(needsTiltPermission()), []);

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
      title={viewer === 'guest' ? '다섯 명의 칭호' : flipped ? '올해의 나' : `${nameOf(player)}의 한 해를 한 장에`}
      note={flipped ? '카드를 기울여 보세요' : '카드를 눌러 뒤집으세요'}
      done={flipped && isLast}
      actions={
        !flipped ? (
          <Button onClick={flip}>뒤집기</Button>
        ) : (
          <>
            <Button
              onClick={() => {
                if (isLast) return complete();
                setFlipped(false);
                setIndex(index + 1);
              }}
            >
              {isLast ? '마지막 칩 놓기' : `${nameOf(cards[index + 1])} 카드 보기`}
            </Button>
            {askTilt && (
              <Button
                quiet
                onClick={() => {
                  setAskTilt(false);
                  void (DeviceOrientationEvent as unknown as Required<OrientationPermission>)
                    .requestPermission()
                    .catch(() => {});
                }}
              >
                휴대폰을 기울여서 보기
              </Button>
            )}
          </>
        )
      }
    >
      <TitleCard key={player} player={player} flipped={flipped} onFlip={flip} />
    </Scene>
  );
}
