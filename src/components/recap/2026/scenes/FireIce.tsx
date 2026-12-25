'use client';

import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { josa } from '@/utils/korean';
import { Comfort } from '@/utils/recap2026/types';
import { useRecap } from '../context';
import { nameOf, rangeLabel, whole } from '../format';
import { prepareCanvas, useHoldCounter } from '../hooks';
import { Button, Chip, Scene, cx } from '../kit';
import { getSound, vibrate } from '../sound';
import styles from '../recap.module.css';

const comfortText = (comfort: Comfort) => {
  if (comfort.kind === 'played') return `그래도 이번\u00A0해 ${comfort.games}판 출전`;
  return `${comfort.kind === 'after' ? '그 뒤로' : '시즌 후반엔'} ${whole(comfort.winrate)}%`;
};

/** 연승이 쌓일수록 불티가 늘어난다 */
function Embers({ heat }: { heat: number }) {
  const { reduced } = useRecap();
  const ref = useRef<HTMLCanvasElement>(null);
  const heatRef = useRef(heat);
  useEffect(() => {
    heatRef.current = heat;
  });

  useEffect(() => {
    if (reduced) return;
    const { context, width, height } = prepareCanvas(ref.current!);
    const sparks: Array<{ x: number; y: number; speed: number; size: number; drift: number }> = [];
    let frame = 0;
    let previous = performance.now();
    const loop = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000);
      previous = now;
      if (Math.random() < heatRef.current * 0.9) {
        sparks.push({
          x: Math.random() * width,
          y: height + 6,
          speed: 90 + Math.random() * 200 * heatRef.current,
          size: 1.5 + Math.random() * 3,
          drift: Math.random() * 6
        });
      }
      context.clearRect(0, 0, width, height);
      for (let i = sparks.length - 1; i >= 0; i -= 1) {
        const spark = sparks[i];
        spark.y -= spark.speed * delta;
        if (spark.y < 0) {
          sparks.splice(i, 1);
          continue;
        }
        context.globalAlpha = spark.y / height;
        context.fillStyle = spark.size > 3 ? '#FFD08A' : '#FF7A2F';
        context.beginPath();
        context.arc(spark.x + Math.sin(spark.y / 30 + spark.drift) * 8, spark.y, spark.size, 0, Math.PI * 2);
        context.fill();
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [reduced]);

  return <canvas ref={ref} className={styles.embers} aria-hidden="true" />;
}

/** 연패 수만큼 금이 가고, 다 가면 그 금을 따라 깨진다 */
function IceSheet({ cracks, total, broken }: { cracks: number; total: number; broken: boolean }) {
  const pieces = Math.max(total, 3);
  const shards = useMemo(() => {
    const center = [50, 78];
    const rim = Array.from({ length: pieces }, (_, i) => {
      // 간격이 일정하면 피자처럼 보여 조금씩 흔든다
      const angle = ((i + 0.35 * Math.sin(i * 7.3)) / pieces) * Math.PI * 2;
      return [center[0] + Math.cos(angle) * 140, center[1] + Math.sin(angle) * 140];
    });
    return rim.map((from, i) => {
      const to = rim[(i + 1) % pieces];
      const middle = [(from[0] + to[0]) / 2 - center[0], (from[1] + to[1]) / 2 - center[1]];
      return { points: [center, from, to].map((p) => p.join(',')).join(' '), from, center, middle };
    });
  }, [pieces]);

  return (
    <svg
      className={cx(styles.ice, broken && styles.iceBroken)}
      viewBox="0 0 100 160"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {shards.map((shard, i) => (
        <polygon
          key={i}
          points={shard.points}
          style={{ '--dx': `${shard.middle[0] * 1.2}px`, '--dy': `${shard.middle[1] * 1.2 + 40}px` } as CSSProperties}
        />
      ))}
      {!broken &&
        shards
          .slice(0, cracks)
          .map((shard, i) => (
            <line key={i} x1={shard.center[0]} y1={shard.center[1]} x2={shard.from[0]} y2={shard.from[1]} />
          ))}
    </svg>
  );
}

function Fire({ onNext }: { onNext: () => void }) {
  const { story, announce } = useRecap();
  const { win } = story.streaks;
  const hold = useHoldCounter(win.length, (count) => {
    getSound().tick();
    if (count === win.length) getSound().ice();
  });
  const done = hold.count === win.length;

  useEffect(() => {
    if (done) announce(`올해 최장 연승은 ${nameOf(win.player)}의 ${win.length}연승입니다.`);
  }, [done, announce, win]);

  return (
    <Scene
      className={cx(styles.fire, done && styles.frozen)}
      title={done ? `${nameOf(win.player)}, 아무도 못 말렸다` : '올해 가장 뜨거웠던 연승'}
      note={done ? rangeLabel(win.from, win.to) : '꾹 누르고 있으면 타올라요'}
      actions={
        done ? (
          <Button onClick={onNext}>반대로, 가장 추웠던 때는</Button>
        ) : (
          <Button quiet onClick={hold.finish}>
            한 번에 보기
          </Button>
        )
      }
    >
      <div className={styles.fireGlow} style={{ '--heat': hold.count / win.length } as CSSProperties} />
      {!done && <Embers heat={hold.count / win.length} />}
      <button
        type="button"
        className={cx(styles.holdPad, hold.holding && styles.holding)}
        disabled={done}
        aria-label="길게 눌러 연승 세기"
        {...hold.handlers}
      >
        <span className={styles.number}>
          {hold.count}
          <span className={styles.unit}>연승</span>
        </span>
      </button>
      {done && <Chip player={win.player} size="72px" className={styles.pop} />}
    </Scene>
  );
}

function Ice() {
  const { story, complete, announce } = useRecap();
  const { lose, samePlayer, comfort } = story.streaks;
  const hold = useHoldCounter(lose.length, (count) => {
    getSound().ice();
    if (count === lose.length) vibrate(10);
  });
  const done = hold.count === lose.length;
  const name = nameOf(lose.player);

  useEffect(() => {
    if (done) announce(`올해 최장 연패는 ${name}의 ${lose.length}연패입니다. ${comfortText(comfort)}.`);
  }, [done, announce, name, lose.length, comfort]);

  return (
    <Scene
      className={styles.iceScene}
      title={done ? (samePlayer ? `${name}의 롤러코스터` : `${name}${josa(name, '은/는')} 얼음을 깼다`) : '올해 가장 추웠던 연패'}
      note={done ? `${rangeLabel(lose.from, lose.to)}, ${lose.length}연패` : '꾹 눌러서 얼음을 깨 주세요'}
      done={done}
      actions={
        done ? (
          <Button onClick={complete}>칩 놓기</Button>
        ) : (
          <Button quiet onClick={hold.finish}>
            한 번에 보기
          </Button>
        )
      }
    >
      <IceSheet cracks={hold.count} total={lose.length} broken={done} />
      {done ? (
        <div className={styles.comfort}>
          <Chip player={lose.player} size="96px" />
          <strong>{comfortText(comfort)}</strong>
          {samePlayer && <span>최장 연승도 최장 연패도 한 사람이 다 했어요</span>}
        </div>
      ) : (
        <button
          type="button"
          className={cx(styles.holdPad, hold.holding && styles.holding)}
          aria-label="길게 눌러 연패 세기"
          {...hold.handlers}
        >
          <span className={styles.number}>
            {hold.count}
            <span className={styles.unit}>연패</span>
          </span>
        </button>
      )}
    </Scene>
  );
}

export function FireIce() {
  const [cold, setCold] = useState(false);
  return cold ? <Ice key="ice" /> : <Fire key="fire" onNext={() => setCold(true)} />;
}
