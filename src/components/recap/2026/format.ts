import { getPlayerDisplayName } from '@/utils/playerNames';
import { Player, Story } from '@/utils/recap2026/types';
import { Guesses } from './context';

export const nameOf = (player: Player) => getPlayerDisplayName(player);
export const teamName = (players: Player[]) => players.map(nameOf).join('·');
export const oneDecimal = (value: number) => value.toFixed(1);
export const whole = (value: number) => String(Math.round(value));

/** 'YYYY-MM-DD' → '1월 9일' */
export const dayLabel = (date: string) => {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
};

export const rangeLabel = (from: string, to: string) => {
  if (from === to) return dayLabel(from);
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);
  return `${dayLabel(from)}~${sameMonth ? `${Number(to.slice(8))}일` : dayLabel(to)}`;
};

const clock = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23'
});
export const timeLabel = (iso: string) => clock.format(new Date(iso));

export const championOf = (story: Story): Player =>
  Object.values(story.perPlayer).find((summary) => summary.rank === 1)!.player;

/** 판 수 예측은 실제의 ±10% 안이면 맞힌 것으로 본다 */
export const isGamesHit = (story: Story, guess: number) =>
  Math.abs(guess - story.totals.games) <= story.totals.games * 0.1;

export function scoreGuesses(story: Story, guesses: Guesses) {
  const results = [
    guesses.games === undefined ? null : isGamesHit(story, guesses.games),
    guesses.team === undefined ? null : guesses.team === story.teams[0].key,
    guesses.champion === undefined ? null : guesses.champion === championOf(story)
  ].filter((result) => result !== null);
  return { asked: results.length, hits: results.filter(Boolean).length };
}
