import { josa } from '../korean';
import { getPlayerDisplayName } from '../playerNames';
import { MIN_SAMPLE, RECAP_PLAYERS, hasPlayer, isTeammate, koreaHour, maxBy, rateOf } from './base';
import { halves } from './streaks';
import { NumberedGame, Player, PlayerSummary, Rate, Title } from './types';

interface Context {
  games: NumberedGame[];
  days: number;
  summary: Record<Player, PlayerSummary>;
}

interface Candidate {
  score: number;
  title: Title;
}

type Rule = (player: Player, context: Context) => Candidate | null;

const percent = (rate: Rate) => `${Math.round(rate.winrate)}%`;

/** 앞쪽 승률이 더 높고 양쪽 표본이 충분할 때만 차이를 돌려준다 */
const gap = (a: Rate, b: Rate): number | null =>
  Math.min(a.total, b.total) >= MIN_SAMPLE && a.winrate > b.winrate ? a.winrate - b.winrate : null;

const mostLeadDays = (context: Context) =>
  Math.max(...RECAP_PLAYERS.map((player) => context.summary[player].leadDays));

const comeback: Rule = (player, context) => {
  const { rank, leadDays } = context.summary[player];
  if (rank !== 1 || leadDays === mostLeadDays(context)) return null;
  const reason =
    leadDays === 1
      ? '1위로 끝난 날은 딱 하루, 마지막 날'
      : `1위로 끝난 날은 ${leadDays}일, 마지막 날 포함`;
  return { score: 1, title: { id: 'comeback', name: '왕좌의 역전', reason } };
};

const reign: Rule = (player, context) => {
  const { leadDays } = context.summary[player];
  if (leadDays === 0 || leadDays !== mostLeadDays(context)) return null;
  return {
    score: leadDays,
    title: { id: 'reign', name: '장기 집권', reason: `${context.days}일 중 ${leadDays}일은 1위로 끝남` }
  };
};

const spurt: Rule = (player, { games }) => {
  const { early, late } = halves(games, player);
  const score = gap(late, early);
  if (score === null) return null;
  return {
    score,
    title: { id: 'spurt', name: '후반 스퍼트', reason: `전반 ${percent(early)} → 후반 ${percent(late)}` }
  };
};

const daylight: Rule = (player, { games }) => {
  const mine = games.filter((game) => hasPlayer(game, player));
  const day = rateOf(mine.filter((game) => koreaHour(game.at) >= 7 && koreaHour(game.at) < 18), player);
  const dawn = rateOf(mine.filter((game) => koreaHour(game.at) < 7), player);
  const score = gap(day, dawn);
  if (score === null) return null;
  return {
    score,
    title: { id: 'daylight', name: '낮의 지배자', reason: `낮엔 ${percent(day)}, 새벽엔 ${percent(dawn)}` }
  };
};

const duo: Rule = (player, { games }) => {
  const mine = games.filter((game) => hasPlayer(game, player));
  const pairs = RECAP_PLAYERS.filter((other) => other !== player).flatMap((other) => {
    const together = rateOf(mine.filter((game) => isTeammate(game, player, other)), player);
    const apart = rateOf(mine.filter((game) => !isTeammate(game, player, other)), player);
    const score = gap(together, apart);
    return score === null ? [] : [{ score, other, together, apart }];
  });
  const best = maxBy(pairs, (pair) => pair.score);
  if (!best) return null;
  const partner = getPlayerDisplayName(best.other);
  const reason = `${partner}${josa(partner, '이랑/랑')} 하면 ${percent(best.together)}, 아니면 ${percent(best.apart)}`;
  return { score: best.score, title: { id: 'duo', name: '찰떡궁합', reason } };
};

const regular: Rule = (player, { games, summary }) => ({
  score: summary[player].played,
  title: { id: 'regular', name: '최다 출전', reason: `${games.length}판 중 ${summary[player].played}판 참가` }
});

const streak: Rule = (player, { summary }) => ({
  score: summary[player].winStreak,
  title: { id: 'streak', name: '연승 엔진', reason: `최장 ${summary[player].winStreak}연승` }
});

const RULES: Rule[] = [comeback, reign, spurt, daylight, duo, regular, streak];

/** 위 규칙부터 한 명씩 정하고 이미 받은 사람은 제외한다 */
export function buildTitles(context: Context): Record<Player, Title> {
  const titles = {} as Record<Player, Title>;
  for (const rule of RULES) {
    const candidates = RECAP_PLAYERS.filter((player) => !titles[player]).flatMap((player) => {
      const candidate = rule(player, context);
      return candidate ? [{ player, ...candidate }] : [];
    });
    const winner = maxBy(candidates, (candidate) => candidate.score);
    if (winner) titles[winner.player] = winner.title;
  }
  for (const player of RECAP_PLAYERS) {
    titles[player] ??= {
      id: 'keeper',
      name: '테이블 지킴이',
      reason: `올해 ${context.summary[player].played}판 참가`
    };
  }
  return titles;
}
