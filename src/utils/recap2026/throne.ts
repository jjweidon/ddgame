import { RECAP_PLAYERS, koreaDate, perPlayer } from './base';
import { NumberedGame, Player, Throne, TimelineEntry } from './types';

const MIN_PLAYED = 10;
const LOCK_WINDOW = 30;
const SLOW_TAIL = 10;

/**
 * 각 판 직후의 누적 승률 순위. 패널티는 부여된 시각 이후의 첫 판부터 반영하고,
 * 마지막 판 이후의 패널티는 마지막 판에 반영해 최종 순위와 맞춘다.
 * 동률은 출전 수가 많은 쪽, 그래도 같으면 이전 순위를 유지한다.
 */
export function buildTimeline(games: NumberedGame[], penalties: Array<{ player: Player; at: number }>) {
  const wins = perPlayer(() => 0);
  const total = perPlayer(() => 0);
  const played = perPlayer(() => 0);
  const rate = (player: Player) => (total[player] ? wins[player] / total[player] : 0);

  let order = [...RECAP_PLAYERS];
  let nextPenalty = 0;
  let startNo: number | null = null;

  const timeline = games.map((game, index): TimelineEntry => {
    const isLast = index === games.length - 1;
    while (nextPenalty < penalties.length && (isLast || penalties[nextPenalty].at <= game.at)) {
      total[penalties[nextPenalty].player] += 1;
      nextPenalty += 1;
    }
    for (const player of game.winners) wins[player] += 1;
    for (const player of [...game.winners, ...game.losers]) {
      total[player] += 1;
      played[player] += 1;
    }

    const previous = order;
    order = [...previous].sort(
      (a, b) => rate(b) - rate(a) || played[b] - played[a] || previous.indexOf(a) - previous.indexOf(b)
    );
    if (startNo === null && RECAP_PLAYERS.every((player) => played[player] >= MIN_PLAYED)) startNo = game.no;

    return {
      no: game.no,
      at: new Date(game.at).toISOString(),
      winners: game.winners,
      losers: game.losers,
      ranks: startNo === null ? null : perPlayer((player) => order.indexOf(player) + 1),
      rates: perPlayer((player) => Math.round(rate(player) * 1000) / 10)
    };
  });

  return { timeline, startNo, finalOrder: order };
}

export const leaderOf = (entry: TimelineEntry): Player | null =>
  entry.ranks ? RECAP_PLAYERS.find((player) => entry.ranks![player] === 1) ?? null : null;

/**
 * 마지막 1위 교체가 끝에서 30판 안에 있으면, 그 교체(L) 이전 30판 안의 첫 교체 직전에서 잠근다.
 * 아니면 잠그지 않고 마지막 10판만 느리게 재생한다.
 */
export function buildThrone(timeline: TimelineEntry[], startNo: number | null): Throne {
  const changes: Throne['changes'] = [];
  let leader: Player | null = null;
  for (const entry of timeline) {
    const current = leaderOf(entry);
    if (current && leader && current !== leader) changes.push({ no: entry.no, player: current });
    leader = current;
  }

  const total = timeline.length;
  const first = startNo ?? total;
  const last = changes[changes.length - 1];
  if (last && last.no > total - LOCK_WINDOW) {
    const opening = changes.find((change) => change.no >= last.no - LOCK_WINDOW) ?? last;
    return { startNo, changes, stopNo: opening.no - 1, locked: true };
  }
  return { startNo, changes, stopNo: Math.max(first, total - SLOW_TAIL), locked: false };
}

/** 날짜(KST)별로 그날 마지막 판 직후의 1위 */
export function dailyLeaders(timeline: TimelineEntry[]): Map<string, Player | null> {
  return new Map(timeline.map((entry) => [koreaDate(Date.parse(entry.at)), leaderOf(entry)]));
}
