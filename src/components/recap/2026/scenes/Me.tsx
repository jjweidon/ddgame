'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { loadCard } from '../card';
import { useRecap } from '../context';
import { josa } from '@/utils/korean';
import { DayChange, Player, Streak } from '@/utils/recap2026/types';
import { dayLabel, nameOf, oneDecimal, rangeLabel, whole } from '../format';
import { useTilt } from '../hooks';
import { Button, Chip, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

const streakText = (run: Streak, unit: string) => `${run.length}${unit} · ${rangeLabel(run.from, run.to)}`;
const dayText = (day: DayChange) =>
  `${dayLabel(day.date)} · ${day.change > 0 ? '+' : '−'}${oneDecimal(Math.abs(day.change))}%p`;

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
      ? [['최고의 파트너', `${nameOf(me.partner.player)}${josa(nameOf(me.partner.player), '이랑/랑')} ${whole(me.partner.winrate)}%`] as [string, string]]
      : []),
    ...(me.nemesis
      ? [['버거운 상대', `${nameOf(me.nemesis.player)} 상대로 ${whole(me.nemesis.winrate)}%`] as [string, string]]
      : []),
    ['최장 연승', streakText(me.winRun, '연승')],
    ...(me.loseRun.length > 0 ? [['최장 연패', streakText(me.loseRun, '연패')] as [string, string]] : []),
    ...(me.bestDay ? [['승률 제일 오른 날', dayText(me.bestDay)] as [string, string]] : []),
    ...(me.worstDay ? [['승률 제일 떨어진 날', dayText(me.worstDay)] as [string, string]] : [])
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
