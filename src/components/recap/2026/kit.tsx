'use client';

import { CSSProperties, ReactNode, useEffect, useRef, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player } from '@/utils/recap2026/types';
import { useRecap } from './context';
import { nameOf } from './format';
import { animate, prepareCanvas } from './hooks';
import { CHIPS, GOLD } from './theme';
import styles from './recap.module.css';

export const cx = (...names: Array<string | false | null | undefined>) => names.filter(Boolean).join(' ');

export function Chip({ player, size, className }: { player: Player; size?: string; className?: string }) {
  const style = { '--chip': CHIPS[player].color, ...(size && { '--size': size }) } as CSSProperties;
  return (
    <span className={cx(styles.chip, className)} style={style} aria-hidden="true">
      <span className={styles.chipFace}>{CHIPS[player].initial}</span>
    </span>
  );
}

/** 자릿수가 굴러가며 확정되는 숫자 */
export function Odometer({ value, unit, className }: { value: string; unit?: string; className?: string }) {
  const { reduced } = useRecap();
  const [rolled, setRolled] = useState(reduced);
  useEffect(() => {
    const timer = window.setTimeout(() => setRolled(true), 40);
    return () => window.clearTimeout(timer);
  }, []);
  const duration = Math.min(1400, 800 + value.length * 150);

  return (
    <span className={cx(styles.number, className)}>
      <span className={styles.srOnly}>{`${value}${unit ?? ''}`}</span>
      <span aria-hidden="true" className={styles.digits}>
        {[...value].map((char, index) =>
          /\d/.test(char) ? (
            <span key={index} className={styles.digit}>
              <span
                className={styles.digitStrip}
                style={{
                  transform: `translateY(${rolled ? -(10 + Number(char)) * 5 : 0}%)`,
                  transitionDuration: `${duration - index * 80}ms`
                }}
              >
                {Array.from({ length: 20 }, (_, n) => (
                  <span key={n}>{n % 10}</span>
                ))}
              </span>
            </span>
          ) : (
            <span key={index}>{char}</span>
          )
        )}
        {unit && <span className={styles.unit}>{unit}</span>}
      </span>
    </span>
  );
}

interface SceneProps {
  title: string;
  note?: ReactNode;
  children: ReactNode;
  /** 아래쪽 버튼 영역 */
  actions?: ReactNode;
  /** 결과가 나온 뒤에는 건너뛰기를 숨긴다 */
  done?: boolean;
  className?: string;
}

export function Scene({ title, note, children, actions, done, className }: SceneProps) {
  const { complete } = useRecap();
  return (
    <section className={cx(styles.scene, className)}>
      <header className={styles.sceneHead}>
        <h2 className={styles.title}>{title}</h2>
        {note && <p className={styles.note}>{note}</p>}
      </header>
      <div className={styles.sceneBody}>{children}</div>
      <footer className={styles.actions}>
        {actions}
        {!done && (
          <button type="button" className={styles.textButton} onClick={complete}>
            이 장 건너뛰기
          </button>
        )}
      </footer>
    </section>
  );
}

export function Button({
  children,
  onClick,
  quiet,
  disabled
}: {
  children: ReactNode;
  onClick: () => void;
  quiet?: boolean;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={quiet ? styles.quietButton : styles.button} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

/** 다섯 명 중 한 명 고르기 */
export function PlayerPicker({ value, onPick }: { value?: Player; onPick: (player: Player) => void }) {
  return (
    <div className={styles.playerPicker}>
      {RECAP_PLAYERS.map((player) => (
        <button
          key={player}
          type="button"
          className={styles.playerOption}
          aria-pressed={value === player}
          onClick={() => onPick(player)}
        >
          <Chip player={player} size="56px" />
          <span>{nameOf(player)}</span>
        </button>
      ))}
    </div>
  );
}

/** 금색 조각이 터지는 효과. trigger가 바뀔 때마다 한 번 (4장 역전과 피날레에만 쓴다) */
export function GoldBurst({ trigger }: { trigger: number }) {
  const { reduced } = useRecap();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!trigger || reduced || !ref.current) return;
    const { context, width, height } = prepareCanvas(ref.current);
    const pieces = Array.from({ length: 70 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 380;
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160,
        size: 3 + Math.random() * 6,
        spin: Math.random() * 8
      };
    });
    return animate(
      1300,
      (progress) => {
        const t = progress * 1.3;
        context.clearRect(0, 0, width, height);
        context.fillStyle = GOLD;
        context.globalAlpha = 1 - progress;
        for (const piece of pieces) {
          context.save();
          context.translate(width / 2 + piece.vx * t, height * 0.38 + piece.vy * t + 420 * t * t);
          context.rotate(piece.spin * t);
          context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
          context.restore();
        }
      },
      () => context.clearRect(0, 0, width, height)
    );
  }, [trigger, reduced]);

  return <canvas ref={ref} className={styles.burst} aria-hidden="true" />;
}
