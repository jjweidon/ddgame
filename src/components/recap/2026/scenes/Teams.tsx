'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Player } from '@/utils/recap2026/types';
import { useRecap } from '../context';
import { nameOf, teamName, timeLabel, whole } from '../format';
import { animate, easeOut, prepareCanvas } from '../hooks';
import { Button, Chip, Odometer, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import styles from '../recap.module.css';

const CLEAR_RATIO = 0.45;

function Pair({ players, size }: { players: Player[]; size: string }) {
  return (
    <span className={styles.pair}>
      {players.map((player) => (
        <Chip key={player} player={player} size={size} />
      ))}
    </span>
  );
}

/** 손가락으로 긁어 내는 은박. 절반쯤 긁으면 onClear */
function ScratchFoil({ onClear }: { onClear: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const moves = useRef(0);

  useEffect(() => {
    const { context, width, height } = prepareCanvas(ref.current!);
    context.fillStyle = '#9FB0A6';
    context.fillRect(0, 0, width, height);
    context.strokeStyle = '#B7C4BC';
    context.lineWidth = 7;
    for (let x = -height; x < width; x += 20) {
      context.beginPath();
      context.moveTo(x, height);
      context.lineTo(x + height, 0);
      context.stroke();
    }
    context.fillStyle = '#1A1A1A';
    context.font = `700 20px ${getComputedStyle(ref.current!).fontFamily}`;
    context.textAlign = 'center';
    context.fillText('여기를 긁어 보세요', width / 2, height / 2);
  }, []);

  const clearedRatio = () => {
    const canvas = ref.current!;
    const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    let clear = 0;
    let seen = 0;
    for (let i = 3; i < data.length; i += 4 * 97) {
      seen += 1;
      if (data[i] === 0) clear += 1;
    }
    return clear / seen;
  };

  const scratch = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!last.current) return;
    const box = event.currentTarget.getBoundingClientRect();
    const point = { x: event.clientX - box.left, y: event.clientY - box.top };
    const context = event.currentTarget.getContext('2d')!;
    context.globalCompositeOperation = 'destination-out';
    context.lineWidth = 52;
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(point.x, point.y);
    context.stroke();
    last.current = point;
    moves.current += 1;
    if (moves.current % 6 === 0) getSound().tick();
    if (moves.current % 10 === 0 && clearedRatio() > CLEAR_RATIO) onClear();
  };

  return (
    <canvas
      ref={ref}
      className={styles.foil}
      aria-hidden="true"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        const box = event.currentTarget.getBoundingClientRect();
        last.current = { x: event.clientX - box.left, y: event.clientY - box.top };
        scratch(event);
      }}
      onPointerMove={scratch}
      onPointerUp={() => {
        last.current = null;
        if (clearedRatio() > CLEAR_RATIO) onClear();
      }}
      onPointerCancel={() => {
        last.current = null;
      }}
    />
  );
}

function BestTeam({ scratch, onNext }: { scratch: boolean; onNext: () => void }) {
  const { story, guesses, announce, reduced } = useRecap();
  const [stage, setStage] = useState<'foil' | 'front' | 'back'>(scratch ? 'foil' : 'front');
  const best = story.teams[0];
  const picked = story.teams.findIndex((team) => team.key === guesses.team);
  const name = teamName(best.players);

  useEffect(() => {
    if (stage !== 'front') return;
    const timer = window.setTimeout(() => {
      getSound().card();
      setStage('back');
    }, reduced ? 600 : 1300);
    return () => window.clearTimeout(timer);
  }, [stage, reduced]);

  useEffect(() => {
    if (stage === 'back') announce(`올해 최강 팀은 ${name}, 승률 ${whole(best.winrate)}퍼센트입니다.`);
  }, [stage, name, best.winrate, announce]);

  const verdict =
    picked === -1
      ? `${best.total}판에서 ${best.wins}승`
      : picked === 0
        ? '내 감이 맞았어요!'
        : `내가 고른 ${teamName(story.teams[picked].players)}은 ${whole(story.teams[picked].winrate)}%, ${picked + 1}위`;

  return (
    <Scene
      title={stage === 'foil' ? '정답을 긁어 보세요' : '올해의 최강 팀'}
      note={stage === 'back' ? verdict : '\u00A0'}
      actions={
        stage === 'back' ? (
          <Button onClick={onNext}>가장 많이 붙은 상대는?</Button>
        ) : (
          <Button quiet disabled={stage === 'front'} onClick={() => setStage('front')}>
            한 번에 보기
          </Button>
        )
      }
    >
      <div className={cx(styles.teamCard, stage === 'back' && styles.teamCardFlipped)}>
        <div className={styles.teamInner}>
          <div className={styles.teamFront} aria-hidden={stage === 'foil'}>
            <Pair players={best.players} size="84px" />
            <strong>{name}</strong>
            <span className={styles.stamp}>
              {best.prev ? `작년 ${whole(best.prev.winrate)}%` : '작년엔 만난 적 없음'}
            </span>
          </div>
          <div className={styles.teamBack} aria-hidden={stage !== 'back'}>
            <strong>{name}</strong>
            {stage === 'back' && <Odometer value={whole(best.winrate)} unit="%" />}
            <span>
              {best.wins}승 {best.total - best.wins}패
              {best.prev && `, 작년엔 ${whole(best.prev.winrate)}%`}
            </span>
          </div>
        </div>
        {stage === 'foil' && (
          <ScratchFoil
            onClear={() => {
              vibrate(10);
              setStage('front');
            }}
          />
        )}
      </div>
    </Scene>
  );
}

function Rivals() {
  const { story, reduced, complete, announce } = useRecap();
  const rivalry = story.rivalry!;
  const [seen, setSeen] = useState(reduced ? rivalry.total : 0);
  const sheet = useRef<HTMLDialogElement>(null);
  const [left, right] = rivalry.teams;
  const done = seen === rivalry.total;

  const diffs = useMemo(() => {
    let diff = 0;
    return [0, ...rivalry.games.map((game) => (diff += game.winner === 0 ? -1 : 1))];
  }, [rivalry]);
  const reach = Math.max(1, ...diffs.map(Math.abs));

  useEffect(() => {
    if (reduced) return;
    return animate(2600, (progress) => setSeen(Math.round(easeOut(progress) * rivalry.total)));
  }, [reduced, rivalry.total]);

  useEffect(() => {
    if (!done) return;
    announce(
      `가장 많이 맞붙은 대진. ${teamName(left.players)} ${left.wins}승, ${teamName(right.players)} ${right.wins}승.`
    );
  }, [done, announce, left, right]);

  const leftWins = (seen - diffs[seen]) / 2;
  return (
    <Scene
      title={`${rivalry.total}번 붙은 숙명의 대결`}
      note="올해 가장 많이 나온 대진"
      done
      actions={
        <>
          <Button onClick={complete}>칩 놓기</Button>
          <Button quiet onClick={() => sheet.current?.showModal()}>
            {rivalry.total}판 기록 보기
          </Button>
        </>
      }
    >
      <div className={styles.versus}>
        {[left, right].map((team, index) => (
          <div key={index} className={styles.versusSide}>
            <Pair players={team.players} size="52px" />
            <span>{teamName(team.players)}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        className={styles.versusScore}
        onClick={() => sheet.current?.showModal()}
        aria-label={`${left.wins} 대 ${right.wins}, 경기 기록 보기`}
      >
        <span>{leftWins}</span>
        <i>:</i>
        <span>{seen - leftWins}</span>
      </button>
      <div className={styles.rope} aria-hidden="true">
        <span className={styles.ropeLine} style={{ transform: `translateX(${(diffs[seen] / reach) * 12}%)` }}>
          <span className={styles.knot} />
        </span>
      </div>

      <dialog ref={sheet} className={styles.sheet} onClick={(event) => event.target === sheet.current && sheet.current.close()}>
        <div className={styles.sheetBody}>
          <h3>{rivalry.total}번의 기록</h3>
          <ol>
            {rivalry.games.map((game) => (
              <li key={game.no}>
                <span>
                  {game.no}번째 판
                  <small>{timeLabel(game.at)}</small>
                </span>
                <strong>{teamName(rivalry.teams[game.winner].players)} 승</strong>
              </li>
            ))}
          </ol>
          <Button onClick={() => sheet.current?.close()}>닫기</Button>
        </div>
      </dialog>
    </Scene>
  );
}

export function Teams() {
  const { story, guesses, guess, complete } = useRecap();
  const [phase, setPhase] = useState<'pick' | 'best' | 'rivals'>('pick');
  // 정답 순서가 드러나지 않게 이름순으로 늘어놓는다
  const options = useMemo(
    () => [...story.teams].sort((a, b) => teamName(a.players).localeCompare(teamName(b.players), 'ko')),
    [story.teams]
  );

  if (phase === 'best') {
    return (
      <BestTeam
        scratch={guesses.team !== undefined}
        onNext={() => (story.rivalry ? setPhase('rivals') : complete())}
      />
    );
  }
  if (phase === 'rivals') return <Rivals />;
  return (
    <Scene
      title="올해 최강 팀은?"
      note={`${options.length}개 조합 중 승률이 가장 높은 팀을 골라 보세요`}
      actions={
        <Button quiet onClick={() => setPhase('best')}>
          한 번에 보기
        </Button>
      }
    >
      <div className={styles.teamGrid}>
        {options.map((team) => (
          <button
            key={team.key}
            type="button"
            onClick={() => {
              getSound().chip();
              guess({ team: team.key });
              setPhase('best');
            }}
          >
            <Pair players={team.players} size="30px" />
            <span>{team.players.map(nameOf).join('·')}</span>
          </button>
        ))}
      </div>
    </Scene>
  );
}
