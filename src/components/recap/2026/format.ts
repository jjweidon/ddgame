import { getPlayerDisplayName } from '@/utils/playerNames';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';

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

/** 최종 1위부터 순위대로 */
export const standingsOf = (story: Story): Player[] =>
  [...RECAP_PLAYERS].sort((a, b) => story.perPlayer[a].rank - story.perPlayer[b].rank);

export const championOf = (story: Story): Player =>
  Object.values(story.perPlayer).find((summary) => summary.rank === 1)!.player;
