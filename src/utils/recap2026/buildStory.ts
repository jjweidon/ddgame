import { getTeamKey } from '../teamOrder';
import {
  MIN_SAMPLE,
  RECAP_PLAYERS,
  hasPlayer,
  isOpponent,
  isTeammate,
  koreaDate,
  makeRate,
  maxBy,
  numberGames,
  perPlayer,
  rateOf,
  sortPenalties
} from './base';
import { buildStreaks, describeRun, longestRun } from './streaks';
import { buildThrone, buildTimeline, dailyLeaders } from './throne';
import { buildTitles } from './titles';
import {
  DayChange,
  Meeting,
  NumberedGame,
  Player,
  PlayerSummary,
  Rate,
  Rivalry,
  SourceGame,
  SourcePenalty,
  Story,
  TeamResult,
  TimelineEntry
} from './types';

interface YearSource {
  games: SourceGame[];
  penalties: SourcePenalty[];
}

const MEETING_GAP = 7 * 24 * 60 * 60 * 1000;

const groupBy = <T>(items: T[], keyOf: (item: T) => string): Map<string, T[]> => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return groups;
};

/** 기존 Recap과 같은 기준: 직전 판과 7일 넘게 벌어지면 새로운 만남 */
function buildMeetings(games: NumberedGame[]): Meeting[] {
  const groups: NumberedGame[][] = [];
  for (const game of games) {
    const current = groups[groups.length - 1];
    if (current && game.at - current[current.length - 1].at <= MEETING_GAP) current.push(game);
    else groups.push([game]);
  }

  return groups.map((played, index) => {
    const rates = RECAP_PLAYERS.map((player) => ({
      player,
      ...rateOf(played.filter((game) => hasPlayer(game, player)), player)
    }));
    return {
      no: index + 1,
      from: koreaDate(played[0].at),
      to: koreaDate(played[played.length - 1].at),
      days: new Set(played.map((game) => koreaDate(game.at))).size,
      games: played.length,
      best: maxBy(rates, (rate) => rate.winrate + rate.wins / 1000)!
    };
  });
}

function teamRates(games: NumberedGame[]): Map<string, Rate> {
  const counts = new Map<string, [number, number]>();
  for (const game of games) {
    for (const team of [game.winners, game.losers]) {
      const [wins, total] = counts.get(getTeamKey(team)) ?? [0, 0];
      counts.set(getTeamKey(team), [wins + (team === game.winners ? 1 : 0), total + 1]);
    }
  }
  return new Map([...counts].map(([key, [wins, total]]) => [key, makeRate(wins, total)]));
}

function buildTeams(games: NumberedGame[], prevGames: NumberedGame[]): TeamResult[] {
  const prev = teamRates(prevGames);
  return [...teamRates(games)]
    .map(([key, rate]) => ({ key, players: key.split('') as Player[], ...rate, prev: prev.get(key) ?? null }))
    .sort((a, b) => b.winrate - a.winrate || b.wins - a.wins);
}

/** 가장 많이 맞붙은 대진. 횟수가 같으면 더 팽팽한 쪽 */
function buildRivalry(games: NumberedGame[]): Rivalry | null {
  const matchups = groupBy(games, (game) => [getTeamKey(game.winners), getTeamKey(game.losers)].sort().join(' '));
  const results = [...matchups].map(([key, played]) => {
    const [a, b] = key.split(' ');
    const winsA = played.filter((game) => getTeamKey(game.winners) === a).length;
    return { a, b, winsA, winsB: played.length - winsA, played };
  });
  const top = maxBy(results, (item) => item.played.length - Math.abs(item.winsA - item.winsB) / 1000);
  if (!top) return null;
  return {
    teams: [
      { players: top.a.split('') as Player[], wins: top.winsA },
      { players: top.b.split('') as Player[], wins: top.winsB }
    ],
    total: top.played.length,
    games: top.played.map((game) => ({
      no: game.no,
      at: new Date(game.at).toISOString(),
      winner: getTeamKey(game.winners) === top.a ? 0 : 1
    }))
  };
}

function buildPlayerSummaries(
  games: NumberedGame[],
  source: ReturnType<typeof sortPenalties>,
  finalOrder: Player[]
): Record<Player, Omit<PlayerSummary, 'prev' | 'leadDays' | 'bestDay' | 'worstDay'>> {
  return perPlayer((player) => {
    const mine = games.filter((game) => hasPlayer(game, player));
    const { wins, total: played } = rateOf(mine, player);
    const penalties = source.filter((penalty) => penalty.player === player).length;
    const others = RECAP_PLAYERS.filter((other) => other !== player);
    const against = (match: typeof isTeammate) =>
      others
        .map((other) => ({ player: other, ...rateOf(mine.filter((game) => match(game, player, other)), player) }))
        .filter((rate) => rate.total >= MIN_SAMPLE);
    return {
      player,
      ...makeRate(wins, played + penalties),
      rank: finalOrder.indexOf(player) + 1,
      played,
      partner: maxBy(against(isTeammate), (rate) => rate.winrate),
      nemesis: maxBy(against(isOpponent), (rate) => -rate.winrate),
      winStreak: longestRun(games, player, true).length,
      winRun: describeRun(longestRun(games, player, true)),
      loseRun: describeRun(longestRun(games, player, false))
    };
  });
}

/** 그 사람이 출전한 날마다 누적 승률(패널티 포함)이 하루 동안 얼마나 움직였는지 */
function dayChanges(games: NumberedGame[], timeline: TimelineEntry[], player: Player): DayChange[] {
  const mine = games.filter((game) => hasPlayer(game, player));
  const changes: DayChange[] = [];
  let before: number | null = null;
  let playedBefore = 0;
  for (const [date, dayGames] of groupBy(mine, (game) => koreaDate(game.at))) {
    const after = timeline[dayGames[dayGames.length - 1].no - 1].rates[player];
    // 표본이 적은 연초에는 하루에도 승률이 크게 출렁여서 20판 이상 쌓인 뒤부터 본다
    if (before !== null && playedBefore >= MIN_SAMPLE) {
      changes.push({ date, change: Math.round((after - before) * 10) / 10, ...rateOf(dayGames, player) });
    }
    before = after;
    playedBefore += dayGames.length;
  }
  return changes;
}

/** 한 해의 경기와 패널티, 비교할 지난해 기록으로 Recap 장면 데이터를 만든다 */
export function buildStory(year: number, current: YearSource, previous: YearSource): Story | null {
  const games = numberGames(current.games);
  if (games.length === 0) return null;
  const penalties = sortPenalties(current.penalties);
  const prevGames = numberGames(previous.games);
  const prevPenalties = sortPenalties(previous.penalties);

  const { timeline, startNo, finalOrder } = buildTimeline(games, penalties);
  const leaders = [...dailyLeaders(timeline).values()];
  const prevSummaries = buildPlayerSummaries(
    prevGames,
    prevPenalties,
    buildTimeline(prevGames, prevPenalties).finalOrder
  );
  const summaries = buildPlayerSummaries(games, penalties, finalOrder);

  const summary = perPlayer((player): PlayerSummary => {
    const { wins, total, winrate, rank } = prevSummaries[player];
    return {
      ...summaries[player],
      prev: total > 0 ? { wins, total, winrate, rank } : null,
      leadDays: leaders.filter((leader) => leader === player).length,
      bestDay: maxBy(
        dayChanges(games, timeline, player).filter((day) => day.change > 0),
        (day) => day.change
      ),
      worstDay: maxBy(
        dayChanges(games, timeline, player).filter((day) => day.change < 0),
        (day) => -day.change
      )
    };
  });

  const byDay = [...groupBy(games, (game) => koreaDate(game.at))];
  const [date, dayGames] = maxBy(byDay, ([, played]) => played.length)!;
  const meetings = buildMeetings(games);

  return {
    year,
    totals: {
      games: games.length,
      meetings: meetings.length,
      days: byDay.length,
      prevGames: prevGames.length,
      busiestDay: { date, games: dayGames.length }
    },
    meetings,
    teams: buildTeams(games, prevGames),
    rivalry: buildRivalry(games),
    streaks: buildStreaks(games),
    timeline,
    lock: buildThrone(timeline, startNo),
    titles: buildTitles({ games, days: byDay.length, summary }),
    perPlayer: summary
  };
}
