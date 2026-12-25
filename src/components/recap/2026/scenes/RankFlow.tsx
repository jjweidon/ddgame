'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';
import { useRecap } from '../context';
import { nameOf, oneDecimal, rangeLabel } from '../format';
import { animate } from '../hooks';
import { Button, Chip, Scene, cx } from '../kit';
import { getSound } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

const STEP_MS = 850;
/** 칩끼리 겹치지 않게 벌리는 간격(차트 높이의 %) */
const CHIP_GAP = 9;

/** 각 모임의 마지막 판 직후 누적 승률. 순위 집계 전에 끝난 모임은 뺀다 */
export function flowPoints(story: Story) {
  let played = 0;
  return story.meetings.flatMap((meeting) => {
    played += meeting.games;
    const { ranks, rates } = story.timeline[played - 1];
    return ranks ? [{ meeting, ranks, rates }] : [];
  });
}

/** 원래 높이에 가깝게 두면서 서로 CHIP_GAP 이상 떨어뜨린다 */
function spread(heights: Array<{ player: Player; y: number }>) {
  const sorted = [...heights].sort((a, b) => a.y - b.y);
  for (let round = 0; round < 30; round += 1) {
    for (let i = 1; i < sorted.length; i += 1) {
      const lack = CHIP_GAP - (sorted[i].y - sorted[i - 1].y);
      if (lack <= 0) continue;
      sorted[i - 1].y -= lack / 2;
      sorted[i].y += lack / 2;
    }
  }
  return Object.fromEntries(sorted.map(({ player, y }) => [player, y])) as Record<Player, number>;
}

/** 모임마다 다섯 명의 누적 승률이 어떻게 엇갈렸는지 선으로 이어 보여 준다 */
export function RankFlow() {
  const { story, reduced, complete, announce } = useRecap();
  const points = useMemo(() => flowPoints(story), [story]);
  const last = points.length - 1;
  // 모임 사이의 위치. 1.5면 두 번째와 세 번째 모임의 중간
  const [at, setAt] = useState(reduced ? last : 0);
  const [done, setDone] = useState(reduced);
  const plot = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  const values = points.flatMap((point) => Object.values(point.rates));
  const top = Math.max(...values) + 2;
  const bottom = Math.min(...values) - 2;
  const toX = (index: number) => (index / last) * 100;
  const toY = (rate: number) => ((top - rate) / (top - bottom)) * 100;
  const rateAt = (player: Player, position: number) => {
    const from = Math.floor(position);
    const start = points[from].rates[player];
    return start + (points[Math.min(last, from + 1)].rates[player] - start) * (position - from);
  };
  const lineTo = (player: Player, position: number) =>
    [
      ...points.slice(0, Math.floor(position) + 1).map((point, index) => [toX(index), toY(point.rates[player])]),
      [toX(position), toY(rateAt(player, position))]
    ].join(' ');

  const nearest = Math.round(at);
  const { meeting, ranks, rates } = points[nearest];
  const order = [...RECAP_PLAYERS].sort((a, b) => ranks[a] - ranks[b]);
  const summary = order.map((player) => `${ranks[player]}위 ${nameOf(player)} ${oneDecimal(rates[player])}%`).join(', ');
  // 벌린 위치도 모임 사이를 이어야 순위가 엇갈릴 때 칩이 튀지 않는다
  const headsAt = (index: number) =>
    spread(RECAP_PLAYERS.map((player) => ({ player, y: toY(points[index].rates[player]) })));
  const before = headsAt(Math.floor(at));
  const after = headsAt(Math.ceil(at));
  const headY = (player: Player) => before[player] + (after[player] - before[player]) * (at % 1);
  const grid = Array.from({ length: 11 }, (_, index) => index * 10).filter((rate) => rate > bottom && rate < top);

  useEffect(() => {
    if (done) return;
    return animate(
      last * STEP_MS,
      (progress) => {
        // 모임마다 잠깐 머물렀다가 다음 모임으로 넘어간다
        const step = Math.min(last, progress * last);
        const from = Math.floor(step);
        const t = step - from;
        setAt(from + t * t * (3 - 2 * t));
      },
      () => setDone(true)
    );
  }, [done, last]);

  useEffect(() => {
    if (!done && nearest > 0) getSound().chip();
  }, [done, nearest]);

  useEffect(() => {
    if (done) announce('모임별 순위 변동 차트입니다. 좌우 화살표로 모임을 옮길 수 있습니다.');
  }, [done, announce]);

  const finish = useCallback(() => {
    setAt(last);
    setDone(true);
  }, [last]);

  const dragTo = (clientX: number) => {
    const box = plot.current!.getBoundingClientRect();
    setAt(Math.min(1, Math.max(0, (clientX - box.left) / box.width)) * last);
  };
  const release = () => {
    if (!dragging.current) return;
    dragging.current = false;
    setAt((value) => Math.round(value));
  };

  return (
    <Scene
      title="모임마다 엇갈린 순위"
      note={`${meeting.no}번째 모임, ${rangeLabel(meeting.from, meeting.to)}`}
      done
      actions={
        done ? (
          <Button onClick={complete}>칩 놓기</Button>
        ) : (
          <Button quiet onClick={finish}>
            한 번에 보기
          </Button>
        )
      }
    >
      <div
        className={styles.flow}
        role="slider"
        tabIndex={0}
        aria-label="모임별 누적 승률"
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={nearest + 1}
        aria-valuetext={`${meeting.no}번째 모임, ${summary}`}
        onPointerDown={(event) => {
          if (!done) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dragging.current = true;
          dragTo(event.clientX);
        }}
        onPointerMove={(event) => {
          if (dragging.current) dragTo(event.clientX);
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(event) => {
          if (!done || (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft')) return;
          event.preventDefault();
          setAt(Math.min(last, Math.max(0, nearest + (event.key === 'ArrowRight' ? 1 : -1))));
        }}
      >
        <div ref={plot} className={styles.flowPlot} aria-hidden="true">
          {grid.map((rate) => (
            <span key={rate} className={styles.flowGrid} style={{ top: `${toY(rate)}%` }}>
              {rate}%
            </span>
          ))}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <line x1={toX(at)} x2={toX(at)} y1="0" y2="100" className={styles.flowCursor} />
            {done &&
              RECAP_PLAYERS.map((player) => (
                <polyline key={player} points={lineTo(player, last)} stroke={CHIPS[player].color} opacity="0.3" />
              ))}
            {[...order].reverse().map((player) => (
              <polyline key={player} points={lineTo(player, at)} stroke={CHIPS[player].color} />
            ))}
          </svg>
          {RECAP_PLAYERS.map((player) => (
            <span key={player} className={styles.flowHead} style={{ left: `${toX(at)}%`, top: `${headY(player)}%` }}>
              <Chip player={player} size="25px" />
              <b>{oneDecimal(rates[player])}%</b>
            </span>
          ))}
          {points.map((point, index) => (
            <span
              key={point.meeting.no}
              className={cx(styles.flowMonth, index === nearest && styles.flowMonthOn)}
              style={{ left: `${toX(index)}%` }}
            >
              {Number(point.meeting.from.slice(5, 7))}월
            </span>
          ))}
        </div>
      </div>
      <p className={styles.flowHint}>{done ? '누적 승률 기준. 좌우로 끌면 그때 순위가 보여요' : '모임이 끝난 시점의 누적 승률'}</p>
    </Scene>
  );
}
