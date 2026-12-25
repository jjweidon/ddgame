import { MIN_SAMPLE, RECAP_PLAYERS, hasPlayer, koreaDate, maxBy, rateOf } from './base';
import { Comfort, NumberedGame, Player, Story, Streak } from './types';

interface Run {
  player: Player;
  start: number;
  length: number;
  games: NumberedGame[];
}

/** 한 사람의 최장 연승(won=true) 또는 연패. 길이가 같으면 먼저 나온 쪽 */
export function longestRun(allGames: NumberedGame[], player: Player, won: boolean): Run {
  const games = allGames.filter((game) => hasPlayer(game, player));
  const best = { start: 0, length: 0 };
  let length = 0;
  games.forEach((game, index) => {
    length = game.winners.includes(player) === won ? length + 1 : 0;
    if (length > best.length) {
      best.length = length;
      best.start = index - length + 1;
    }
  });
  return { player, games, ...best };
}

/** 그 사람이 출전한 판을 반으로 나눈 전반·후반 승률 */
export function halves(games: NumberedGame[], player: Player) {
  const mine = games.filter((game) => hasPlayer(game, player));
  const middle = Math.floor(mine.length / 2);
  return { early: rateOf(mine.slice(0, middle), player), late: rateOf(mine.slice(middle), player) };
}

function pickComfort(run: Run): Comfort {
  const before = rateOf(run.games.slice(0, run.start), run.player);
  const after = rateOf(run.games.slice(run.start + run.length), run.player);
  // 연초 연패처럼 비교할 판이 몇 개 없으면 전후 비교는 의미가 없다
  if (Math.min(before.total, after.total) >= MIN_SAMPLE && after.winrate > before.winrate) {
    return { kind: 'after', winrate: after.winrate };
  }
  const { early, late } = halves(run.games, run.player);
  if (late.winrate > early.winrate) return { kind: 'late', winrate: late.winrate };
  return { kind: 'played', games: run.games.length };
}

export const describeRun = (run: Run): Streak => {
  const first = run.games[run.start];
  const last = run.games[run.start + run.length - 1];
  return {
    player: run.player,
    length: run.length,
    from: first ? koreaDate(first.at) : '',
    to: last ? koreaDate(last.at) : ''
  };
};

export function buildStreaks(games: NumberedGame[]): Story['streaks'] {
  const longest = (won: boolean) =>
    maxBy(RECAP_PLAYERS.map((player) => longestRun(games, player, won)), (run) => run.length)!;
  const win = longest(true);
  const lose = longest(false);
  return {
    win: describeRun(win),
    lose: describeRun(lose),
    samePlayer: win.player === lose.player,
    comfort: pickComfort(lose)
  };
}
