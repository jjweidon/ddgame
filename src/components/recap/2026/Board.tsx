'use client';

import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Chip, cx } from './kit';
import styles from './recap.module.css';

const COLUMNS = 5;
const ROWS = 7;
const RANKS = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2'];
// 이모지로 바뀌지 않도록 글자 표시 선택자(U+FE0E)를 붙인다
const SUITS = ['\u2660\uFE0E', '\u2665\uFE0E', '\u2663\uFE0E', '\u2666\uFE0E'];

/** 장면 뒤에 늘 남아 있는 시퀀스 보드. 대각선 다섯 칸에 챕터마다 칩이 놓인다 */
export function Board({ chips, lit, complete }: { chips: number; lit: boolean; complete?: boolean }) {
  return (
    <div className={cx(styles.board, lit && styles.boardLit, complete && styles.boardComplete)} aria-hidden="true">
      {Array.from({ length: ROWS * COLUMNS }, (_, index) => {
        const row = Math.floor(index / COLUMNS);
        const column = index % COLUMNS;
        const slot = row - 1 === column ? column : -1;
        const suit = (row + column * 3) % 4;
        return (
          <span
            key={index}
            className={cx(styles.cell, suit % 2 === 1 && styles.cellRed, slot >= 0 && styles.cellSlot)}
          >
            <span>{RANKS[(index * 5) % RANKS.length]}</span>
            <span>{SUITS[suit]}</span>
            {slot >= 0 && slot < chips && <Chip player={RECAP_PLAYERS[slot]} className={styles.boardChip} />}
          </span>
        );
      })}
      {complete && (
        <svg className={styles.boardLine} viewBox="0 0 5 7" preserveAspectRatio="none">
          <line x1="0.5" y1="1.5" x2="4.5" y2="5.5" />
        </svg>
      )}
    </div>
  );
}
