'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { josa } from '@/utils/korean';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';
import { useRecap } from '../context';
import { championOf, nameOf, oneDecimal, teamName, timeLabel } from '../format';
import { Button, Chip, GoldBurst, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

const SKIP_REPLAY_MS = 2500;

type Move = 'up' | 'down';

/** no번째 판에서 순위가 바뀐 사람들 */
function movesAt(timeline: Story['timeline'], no: number): Partial<Record<Player, Move>> {
  const before = timeline[no - 2]?.ranks;
  const after = timeline[no - 1]?.ranks;
  if (!before || !after) return {};
  const moves: Partial<Record<Player, Move>> = {};
  RECAP_PLAYERS.forEach((player) => {
    if (after[player] !== before[player]) moves[player] = after[player] < before[player] ? 'up' : 'down';
  });
  return moves;
}

function Race({ onDone }: { onDone: () => void }) {
  const { story, reduced, announce } = useRecap();
  const { timeline, lock } = story;
  const total = timeline.length;
  const first = Math.min(lock.startNo ?? total, lock.stopNo);
  const [current, setCurrent] = useState(first);
  const [reached, setReached] = useState(first);
  const [playing, setPlaying] = useState(false);
  const [burst, setBurst] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const lanes = useRef<HTMLDivElement>(null);
  const chips = useRef<Partial<Record<Player, HTMLElement | null>>>({});
  const dragging = useRef(false);

  const changes = useMemo(() => new Map(lock.changes.map((change) => [change.no, change.player])), [lock.changes]);
  const entry = timeline[current - 1];
  const ranks = (player: Player) => entry.ranks?.[player] ?? story.perPlayer[player].rank;
  const leader = RECAP_PLAYERS.find((player) => ranks(player) === 1)!;
  const inFinale = reached >= lock.stopNo;
  const newLeader = current > lock.stopNo ? changes.get(current) : undefined;
  // 한 판씩 넘기는 구간에서만 순위 변동을 표시한다
  const moves = useMemo(
    () => (current > lock.stopNo ? movesAt(timeline, current) : {}),
    [current, lock.stopNo, timeline]
  );
  const riser = RECAP_PLAYERS.filter((player) => moves[player] === 'up').sort((a, b) => ranks(a) - ranks(b))[0];

  const goTo = useCallback(
    (target: number) => {
      const next = Math.min(total, Math.max(first, target));
      if (next === current) return;
      const crossed = lock.changes.some(
        ({ no }) => no > Math.min(current, next) && no <= Math.max(current, next)
      );
      setCurrent(next);
      setReached((value) => Math.max(value, next));

      const changedTo = changes.get(next);
      if (next > lock.stopNo && changedTo) {
        const sound = getSound();
        sound.overtake();
        vibrate([30, 40, 60]);
        setBurst((value) => value + 1);
        announce(`${next}번째 판, ${nameOf(changedTo)}${josa(nameOf(changedTo), '이/가')} 1위로 올라섰습니다.`);
        if (!reduced) {
          lanes.current?.animate(
            [0, -7, 6, -4, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })),
            { duration: 420 }
          );
          chips.current[changedTo]?.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.5)', offset: 0.35 }, { transform: 'scale(1)' }],
            { duration: 620, easing: 'cubic-bezier(.2,.9,.3,1.3)' }
          );
        }
      } else if (next > lock.stopNo && Object.keys(movesAt(timeline, next)).length > 0) {
        const moved = movesAt(timeline, next);
        getSound().shift();
        vibrate(20);
        const up = RECAP_PLAYERS.filter((player) => moved[player] === 'up');
        announce(
          `${next}번째 판, ${up.map((player) => `${nameOf(player)} ${timeline[next - 1].ranks![player]}위`).join(', ')}로 올라섰습니다.`
        );
        if (!reduced) {
          RECAP_PLAYERS.forEach((player) => {
            const dir = moved[player];
            if (!dir) return;
            chips.current[player]?.animate(
              dir === 'up'
                ? [{ transform: 'scale(1)' }, { transform: 'scale(1.3)', offset: 0.4 }, { transform: 'scale(1)' }]
                : [0, -4, 4, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
              { duration: dir === 'up' ? 480 : 360, easing: 'cubic-bezier(.2,.9,.3,1.3)' }
            );
          });
        }
      } else if (crossed || next > lock.stopNo) {
        getSound().chip();
      } else if (next % 4 === 0) {
        getSound().tick();
      }
    },
    [announce, changes, current, first, lock, reduced, total, timeline]
  );

  // 잠금 지점에 닿으면 배경음을 멈추고, 잠글 일이 없으면 남은 판을 느리게 이어서 재생한다
  useEffect(() => {
    if (!inFinale) return;
    if (lock.locked) {
      getSound().stopAmbient();
      vibrate(10);
    } else {
      setPlaying(true);
    }
  }, [inFinale, lock.locked]);

  useEffect(() => {
    if (!playing || current >= total) return;
    if (reduced) {
      goTo(total);
      return;
    }
    const beforeStop = current < lock.stopNo;
    const step = beforeStop ? Math.max(1, Math.ceil((lock.stopNo - first) / (SKIP_REPLAY_MS / 32))) : 1;
    const shifted = Object.keys(movesAt(timeline, current)).length > 0;
    const delay = beforeStop ? 32 : changes.has(current) ? 1300 : shifted ? 650 : lock.locked ? 330 : 700;
    const timer = window.setTimeout(
      () => goTo(beforeStop ? Math.min(lock.stopNo, current + step) : current + 1),
      delay
    );
    return () => window.clearTimeout(timer);
  }, [playing, current, total, reduced, goTo, lock, first, changes, timeline]);

  useEffect(() => {
    if (reached < total) return;
    const timer = window.setTimeout(onDone, reduced ? 300 : 1200);
    return () => window.clearTimeout(timer);
  }, [reached, total, onDone, reduced]);

  const scrubTo = (clientX: number) => {
    const box = track.current!.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    goTo(Math.min(lock.stopNo, Math.round(ratio * total)));
  };

  // 지나온 판까지만 그때의 1위 색으로 칠한다. 아직 안 본 구간은 비워 둔다
  const reign = useMemo(() => {
    const bounds = [{ no: first, player: null as Player | null }, ...lock.changes, { no: total + 1, player: null }];
    return bounds.slice(0, -1).map((segment, i) => ({
      from: segment.no,
      to: bounds[i + 1].no,
      player: segment.player ?? RECAP_PLAYERS.find((player) => timeline[first - 1].ranks?.[player] === 1) ?? null
    }));
  }, [first, lock.changes, timeline, total]);

  const remaining = total - current;
  const locked = inFinale && lock.locked;

  return (
    <Scene
      className={cx(locked && styles.lockedScene)}
      title={
        newLeader
          ? `역전! ${nameOf(newLeader)} 1위`
          : riser
            ? `${nameOf(riser)} ${ranks(riser)}위로`
            : locked
              ? remaining > 0
                ? `마지막 ${remaining}판`
                : '마지막 판'
              : '1위는 누가 했을까'
      }
      note={
        locked
          ? current > lock.stopNo
            ? `${teamName(entry.winners)} 승, ${teamName(entry.losers)} 패`
            : `지금 1위는 ${nameOf(leader)}. 여기서부턴 한 판씩 넘겨 보세요`
          : '아래 막대를 좌우로 끌어 보세요'
      }
      actions={
        <div className={locked ? styles.actionRow : styles.actionColumn}>
          {locked && (
            <Button disabled={playing || remaining === 0} onClick={() => goTo(current + 1)}>
              {remaining > 0 ? `다음 판 (${remaining})` : '경기 끝'}
            </Button>
          )}
          <Button quiet disabled={playing || remaining === 0} onClick={() => setPlaying(true)}>
            한 번에 보기
          </Button>
        </div>
      }
    >
      <GoldBurst trigger={burst} />
      <div ref={lanes} className={styles.lanes}>
        {[1, 2, 3, 4, 5].map((rank) => (
          <span key={rank} className={cx(styles.lane, rank === 1 && styles.laneFirst)} aria-hidden="true">
            {rank}
          </span>
        ))}
        {RECAP_PLAYERS.map((player) => (
          <div
            key={player}
            className={styles.runner}
            style={{ transform: `translateY(${(ranks(player) - 1) * 100}%)`, zIndex: 6 - ranks(player) }}
          >
            <span
              ref={(element) => {
                chips.current[player] = element;
              }}
              className={styles.runnerChip}
            >
              <Chip player={player} size="100%" />
            </span>
            <span className={styles.runnerName}>
              {nameOf(player)}
              {moves[player] && (
                <span key={current} className={cx(styles.runnerMove, moves[player] === 'down' && styles.runnerMoveDown)} aria-hidden="true">
                  {moves[player] === 'up' ? '▲' : '▼'}
                </span>
              )}
            </span>
            <span className={styles.runnerRate}>{oneDecimal(entry.rates[player])}%</span>
          </div>
        ))}
      </div>

      <div
        ref={track}
        role="slider"
        tabIndex={0}
        className={cx(styles.scrub, locked && styles.scrubLocked)}
        aria-label="경기 순서"
        aria-valuemin={first}
        aria-valuemax={total}
        aria-valuenow={current}
        aria-valuetext={`${current}번째 판, 1위 ${nameOf(leader)}`}
        onPointerDown={(event) => {
          if (inFinale || playing) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          scrubTo(event.clientX);
        }}
        onPointerMove={(event) => {
          if (dragging.current && !inFinale) scrubTo(event.clientX);
        }}
        onPointerUp={() => {
          dragging.current = false;
        }}
        onPointerCancel={() => {
          dragging.current = false;
        }}
        onKeyDown={(event) => {
          if (playing || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
          event.preventDefault();
          const forward = event.key === 'ArrowRight';
          if (inFinale) {
            if (forward) goTo(current + 1);
            return;
          }
          const step = event.shiftKey ? 10 : 1;
          goTo(Math.min(lock.stopNo, current + (forward ? step : -step)));
        }}
      >
        <svg viewBox={`0 0 ${total} 10`} preserveAspectRatio="none" aria-hidden="true">
          <rect x="0" y="0" width={first} height="10" className={styles.unranked} />
          {reign.map(
            (segment) =>
              segment.player &&
              segment.from <= reached && (
                <rect
                  key={segment.from}
                  x={segment.from - 1}
                  y="0"
                  width={Math.min(segment.to, reached + 1) - segment.from}
                  height="10"
                  fill={CHIPS[segment.player].color}
                />
              )
          )}
        </svg>
        <span className={styles.thumb} style={{ left: `${(current / total) * 100}%` }} />
      </div>
      <p className={styles.stampLine}>
        {(lock.startNo ?? 1) > 1 && <span>회색은 순위 집계 전</span>}
        <span>
          {current}번째 판 · {timeLabel(entry.at)}
        </span>
      </p>
    </Scene>
  );
}

function Result() {
  const { story, complete, announce } = useRecap();
  const champion = championOf(story);
  const standings = [...RECAP_PLAYERS].sort((a, b) => story.perPlayer[a].rank - story.perPlayer[b].rank);
  const name = nameOf(champion);
  const gap = story.perPlayer[champion].winrate - story.perPlayer[standings[1]].winrate;
  const late = story.lock.locked ? story.lock.changes.filter((change) => change.no > story.lock.stopNo) : [];

  useEffect(() => {
    announce(`2026년 1위는 ${name}, 승률 ${oneDecimal(story.perPlayer[champion].winrate)}퍼센트입니다.`);
  }, [announce, name, story, champion]);

  return (
    <Scene
      title={`올해 1위는 ${name}`}
      note={`2위와 ${oneDecimal(gap)}%p 차이`}
      done
      actions={<Button onClick={complete}>칩 놓기</Button>}
    >
      <Chip player={champion} size="38cqw" className={styles.crowned} />
      <ol className={styles.standings}>
        {standings.map((player) => (
          <li key={player}>
            <span>{story.perPlayer[player].rank}</span>
            <Chip player={player} size="28px" />
            <span>{nameOf(player)}</span>
            <strong>{oneDecimal(story.perPlayer[player].winrate)}%</strong>
          </li>
        ))}
      </ol>
      {late.length > 0 && (
        <p className={styles.lateChanges}>
          막판에 1위가 바뀐 판: {late.map((change) => `${change.no}번째 판 ${nameOf(change.player)}`).join(', ')}
        </p>
      )}
    </Scene>
  );
}

export function Throne() {
  const [phase, setPhase] = useState<'race' | 'result'>('race');
  const finish = useCallback(() => setPhase('result'), []);

  // 잠금 지점에서 멈춘 배경음은 이 장을 떠날 때 되살린다
  useEffect(() => () => getSound().startAmbient(), []);

  return phase === 'race' ? <Race onDone={finish} /> : <Result />;
}
