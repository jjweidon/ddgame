'use client';

import { CSSProperties, useEffect, useRef, useState } from 'react';
import { useRecap } from '../context';
import { dayLabel, isGamesHit, nameOf, rangeLabel, whole } from '../format';
import { animate, easeOut, prepareCanvas } from '../hooks';
import { Button, Chip, Scene } from '../kit';
import { getSound, vibrate } from '../sound';
import { CHIPS } from '../theme';
import styles from '../recap.module.css';

const STACKS = 8;
const MIN_GUESS = 50;

/** 한 판에 칩 하나씩, 여덟 줄로 쏟아져 쌓인다 */
function ChipPile({ guess, onDone }: { guess?: number; onDone: () => void }) {
  const { story, reduced } = useRecap();
  const ref = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(onDone);
  const { games } = story.totals;
  const scale = Math.max(games, guess ?? 0) * 1.1;

  useEffect(() => {
    doneRef.current = onDone;
  });

  useEffect(() => {
    const { context, width, height } = prepareCanvas(ref.current!);
    const rows = Math.ceil(games / STACKS);
    const pileHeight = (games / scale) * height;
    const thickness = pileHeight / rows;
    const columnWidth = width / STACKS;
    const chipWidth = columnWidth * 0.86;
    const colors = story.timeline.map((entry) => CHIPS[entry.winners[0]].color);

    const draw = (progress: number) => {
      context.clearRect(0, 0, width, height);
      for (let i = 0; i < games; i += 1) {
        const start = (i / games) * 0.78;
        const fall = Math.min(1, Math.max(0, (progress - start) / 0.22));
        if (fall === 0) break;
        const x = (i % STACKS) * columnWidth + (columnWidth - chipWidth) / 2;
        const rest = height - (Math.floor(i / STACKS) + 1) * thickness;
        const y = rest - (1 - fall * fall) * (rest + 30);
        context.fillStyle = colors[i];
        context.fillRect(x, y, chipWidth, thickness);
        context.fillStyle = 'rgba(255,255,255,.75)';
        context.fillRect(x + chipWidth * 0.18, y, chipWidth * 0.12, thickness);
        context.fillRect(x + chipWidth * 0.7, y, chipWidth * 0.12, thickness);
        context.fillStyle = 'rgba(0,0,0,.28)';
        context.fillRect(x, y + thickness - 1, chipWidth, 1);
      }
    };

    if (reduced) {
      draw(1);
      doneRef.current();
      return;
    }
    let lastTick = 0;
    return animate(
      1900,
      (progress) => {
        draw(progress);
        if (progress - lastTick > 0.06) {
          lastTick = progress;
          getSound().tick();
        }
      },
      () => {
        getSound().chip();
        vibrate(10);
        doneRef.current();
      }
    );
  }, [games, scale, reduced, story.timeline]);

  return (
    <div className={styles.pile} aria-hidden="true">
      <canvas ref={ref} />
      {guess !== undefined && (
        <span className={styles.flag} style={{ bottom: `${(guess / scale) * 100}%` }}>
          <span>내 예측 {guess}</span>
        </span>
      )}
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const { reduced } = useRecap();
  const [value, setValue] = useState(reduced ? to : 0);
  useEffect(() => {
    if (reduced) return;
    return animate(1700, (progress) => setValue(Math.round(easeOut(progress) * to)));
  }, [to, reduced]);
  return (
    <span className={styles.number}>
      <span className={styles.srOnly}>{to}판</span>
      <span aria-hidden="true">
        {value}
        <span className={styles.unit}>판</span>
      </span>
    </span>
  );
}

function Tickets() {
  const { story } = useRecap();
  const max = Math.max(...story.meetings.map((meeting) => meeting.games));
  const ref = useRef<HTMLOListElement>(null);
  const move = (direction: 1 | -1) =>
    ref.current?.scrollBy({ left: direction * ref.current.clientWidth * 0.6, behavior: 'smooth' });

  return (
    <>
      <ol ref={ref} className={styles.tickets} tabIndex={0} aria-label="만남별 티켓">
        {story.meetings.map((meeting, index) => (
          <li
            key={meeting.no}
            className={styles.ticket}
            style={{ '--scale': meeting.games / max, animationDelay: `${index * 40}ms` } as CSSProperties}
          >
            <span className={styles.ticketNo}>{meeting.no}번째 만남</span>
            <span className={styles.ticketDate}>{rangeLabel(meeting.from, meeting.to)}</span>
            <strong className={styles.ticketGames}>
              {meeting.games}
              <small>판</small>
            </strong>
            <span className={styles.ticketBest}>
              <Chip player={meeting.best.player} size="26px" />
              {nameOf(meeting.best.player)} {whole(meeting.best.winrate)}%
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.ticketMoves}>
        <button type="button" onClick={() => move(-1)} aria-label="앞 티켓">
          ←
        </button>
        <span>그때 승률이 가장 높았던 사람</span>
        <button type="button" onClick={() => move(1)} aria-label="다음 티켓">
          →
        </button>
      </div>
    </>
  );
}

export function YearGames() {
  const { story, guesses, guess, complete, announce } = useRecap();
  const { games, prevGames, meetings, days, busiestDay } = story.totals;
  const [phase, setPhase] = useState<'guess' | 'reveal' | 'tickets'>('guess');
  const [settled, setSettled] = useState(false);
  const [value, setValue] = useState(prevGames || 200);
  const maxGuess = Math.max(700, prevGames * 2);
  const picked = guesses.games;

  if (phase === 'guess') {
    return (
      <Scene
        key="guess"
        title="올해 몇 판 했을까?"
        note={prevGames > 0 && `작년에는 ${prevGames}판이었어요`}
        actions={
          <>
            <Button
              onClick={() => {
                guess({ games: value });
                setPhase('reveal');
              }}
            >
              {value}판에 걸기
            </Button>
            <Button quiet onClick={() => setPhase('reveal')}>
              한 번에 보기
            </Button>
          </>
        }
      >
        <span className={styles.number} aria-hidden="true">
          {value}
          <span className={styles.unit}>판</span>
        </span>
        <input
          type="range"
          className={styles.slider}
          min={MIN_GUESS}
          max={maxGuess}
          value={value}
          aria-label="올해 판 수 예측"
          onChange={(event) => setValue(Number(event.target.value))}
        />
      </Scene>
    );
  }

  if (phase === 'reveal') {
    const difference = picked === undefined ? 0 : games - picked;
    const verdict =
      picked === undefined
        ? null
        : difference === 0
          ? '정확히 맞혔어요!'
          : `${Math.abs(difference)}판 ${difference > 0 ? '더 했어요' : '덜 했어요'}${isGamesHit(story, picked) ? '. 이 정도면 적중!' : ''}`;
    return (
      <Scene
        key="reveal"
        title="올해의 판"
        note={settled ? verdict ?? `하루 최다는 ${dayLabel(busiestDay.date)}, ${busiestDay.games}판` : '\u00A0'}
        actions={settled && <Button onClick={() => setPhase('tickets')}>언제 만났더라?</Button>}
      >
        <CountUp to={games} />
        <ChipPile
          guess={picked}
          onDone={() => {
            setSettled(true);
            announce(`올해는 모두 ${games}판을 했습니다. ${verdict ?? ''}`);
          }}
        />
      </Scene>
    );
  }

  return (
    <Scene
      key="tickets"
      title={`${meetings}번 만나 ${days}일을 놀았다`}
      note={`하루 최다는 ${dayLabel(busiestDay.date)}, ${busiestDay.games}판`}
      done
      actions={<Button onClick={complete}>칩 놓기</Button>}
    >
      <Tickets />
    </Scene>
  );
}
