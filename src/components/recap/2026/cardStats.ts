import { MeetingResult, Player, Story, Streak } from '@/utils/recap2026/types';
import { nameOf, oneDecimal, rangeLabel, whole } from './format';

export interface CardStat {
  label: string;
  value: string;
  detail: string;
}

/** 왼쪽이 좋은 기록, 오른쪽이 나쁜 기록 */
export type CardPair = [CardStat, CardStat];

const EMPTY = '-';

const streak = (label: string, run: Streak, unit: string): CardStat =>
  run.length > 0
    ? { label, value: `${run.length}${unit}`, detail: rangeLabel(run.from, run.to) }
    : { label, value: EMPTY, detail: '' };

const meeting = (label: string, result: MeetingResult | null): CardStat => {
  if (!result) return { label, value: EMPTY, detail: '' };
  const record = `${result.wins}승 ${result.total - result.wins}패`;
  const moved =
    result.rankFrom !== null && result.rankTo !== null && result.rankFrom !== result.rankTo
      ? ` · ${result.rankFrom}→${result.rankTo}위`
      : '';
  return { label, value: rangeLabel(result.from, result.to), detail: record + moved };
};

const person = (label: string, rate: { player: Player; winrate: number } | null, suffix: string): CardStat =>
  rate ? { label, value: nameOf(rate.player), detail: `${suffix} ${whole(rate.winrate)}%` } : { label, value: EMPTY, detail: '' };

/** 5장 카드와 공유 카드에 같이 쓰는 승률 문구와 네 쌍의 기록 */
export function cardStats(story: Story, player: Player) {
  const me = story.perPlayer[player];
  const change = me.prev ? me.winrate - me.prev.winrate : null;
  const pairs: CardPair[] = [
    [person('최고의 파트너', me.partner, '같은 팀'), person('최악의 파트너', me.worstPartner, '같은 팀')],
    [person('유리한 상대', me.prey, '상대로'), person('버거운 상대', me.nemesis, '상대로')],
    [streak('최장 연승', me.winRun, '연승'), streak('최장 연패', me.loseRun, '연패')],
    [meeting('최고의 날', me.bestMeeting), meeting('최악의 날', me.worstMeeting)]
  ];
  return {
    winrate: `${oneDecimal(me.winrate)}%`,
    record: `${me.wins}승 ${me.total - me.wins}패`,
    versus:
      change === null ? '작년 기록 없음' : `작년보다 ${change >= 0 ? '+' : '−'}${oneDecimal(Math.abs(change))}%p`,
    rank: `${me.rank}위`,
    pairs
  };
}
