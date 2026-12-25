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
  MeetingResult,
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
function groupMeetings(games: NumberedGame[]): NumberedGame[][] {
  const groups: NumberedGame[][] = [];
  for (const game of games) {
    const current = groups[groups.length - 1];
    if (current && game.at - current[current.length - 1].at <= MEETING_GAP) current.push(game);
    else groups.push([game]);
  }
  return groups;
}

function buildMeetings(groups: NumberedGame[][]): Meeting[] {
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

/** 같은 두 팀이 맞붙은 경기끼리 묶는다 */
const groupMatchups = (games: NumberedGame[]): NumberedGame[][] => [
  ...groupBy(games, (game) => [getTeamKey(game.winners), getTeamKey(game.losers)].sort().join(' ')).values()
];

/** 가장 많이 맞붙은 대진. 횟수가 같으면 더 팽팽한 쪽. team을 주면 그 팀이 낀 대진에서만 찾아 앞에 둔다 */
function pickRivalry(matchups: NumberedGame[][], team?: string): Rivalry | null {
  const results = matchups.flatMap((played) => {
    const keys = [getTeamKey(played[0].winners), getTeamKey(played[0].losers)].sort();
    if (team && !keys.includes(team)) return [];
    const a = team ?? keys[0];
    const b = keys[0] === a ? keys[1] : keys[0];
    const winsA = played.filter((game) => getTeamKey(game.winners) === a).length;
    return [{ a, b, winsA, winsB: played.length - winsA, played }];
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

function buildTeams(games: NumberedGame[], prevGames: NumberedGame[], matchups: NumberedGame[][]): TeamResult[] {
  const prev = teamRates(prevGames);
  return [...teamRates(games)]
    .map(([key, rate]) => ({
      key,
      players: key.split('') as Player[],
      ...rate,
      prev: prev.get(key) ?? null,
      rival: pickRivalry(matchups, key)!
    }))
    .sort((a, b) => b.winrate - a.winrate || b.wins - a.wins);
}

/** 후보가 하나뿐이면 최고와 최악이 같은 사람이 되므로 비워 둔다 */
const againstOthers = <T>(rates: T[], score: (rate: T) => number): T | null =>
  rates.length < 2 ? null : maxBy(rates, score);

function buildPlayerSummaries(
  games: NumberedGame[],
  source: ReturnType<typeof sortPenalties>,
  finalOrder: Player[]
): Record<Player, Omit<PlayerSummary, 'prev' | 'leadDays' | 'bestMeeting' | 'worstMeeting'>> {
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
      worstPartner: againstOthers(against(isTeammate), (rate) => -rate.winrate),
      nemesis: maxBy(against(isOpponent), (rate) => -rate.winrate),
      prey: againstOthers(against(isOpponent), (rate) => rate.winrate),
      winStreak: longestRun(games, player, true).length,
      winRun: describeRun(longestRun(games, player, true)),
      loseRun: describeRun(longestRun(games, player, false))
    };
  });
}

const MIN_MEETING_GAMES = 5;

/**
 * 그 사람이 5판 이상 한 모임마다 성적을 매긴다. 여러 날 이어진 모임도 하나로 본다.
 * 누적 승률 변화만 보면 판 수가 적은 연초가 늘 뽑혀서,
 * 순승수(승−패)를 바탕으로 순위가 한 칸 오를 때마다 2점을 더한다. 동점이면 승률 변화로 가린다.
 */
function meetingResults(groups: NumberedGame[][], timeline: TimelineEntry[], player: Player) {
  const results: Array<MeetingResult & { score: number }> = [];
  for (const played of groups) {
    const mine = played.filter((game) => hasPlayer(game, player));
    if (mine.length < MIN_MEETING_GAMES) continue;
    const firstNo = played[0].no;
    const lastNo = played[played.length - 1].no;
    const before = timeline[firstNo - 2];
    const after = timeline[lastNo - 1];
    const rankFrom = before?.ranks?.[player] ?? null;
    const rankTo = after.ranks?.[player] ?? null;
    const change = before ? Math.round((after.rates[player] - before.rates[player]) * 10) / 10 : 0;
    const rate = rateOf(mine, player);
    const net = rate.wins * 2 - rate.total;
    const rankGain = rankFrom !== null && rankTo !== null ? rankFrom - rankTo : 0;
    results.push({
      from: koreaDate(played[0].at),
      to: koreaDate(played[played.length - 1].at),
      ...rate,
      rankFrom,
      rankTo,
      change,
      score: net + rankGain * 2 + change / 100
    });
  }
  return results;
}

const pickMeeting = (results: Array<MeetingResult & { score: number }>, sign: 1 | -1): MeetingResult | null => {
  const best = maxBy(
    results.filter((result) => result.score * sign > 0),
    (result) => result.score * sign
  );
  if (!best) return null;
  const { score: _score, ...result } = best;
  return result;
};

/** 한 해의 경기와 패널티, 비교할 지난해 기록으로 Recap 장면 데이터를 만든다 */
export function buildStory(year: number, current: YearSource, previous: YearSource): Story | null {
  const games = numberGames(current.games);
  if (games.length === 0) return null;
  const penalties = sortPenalties(current.penalties);
  const prevGames = numberGames(previous.games);
  const prevPenalties = sortPenalties(previous.penalties);

  const { timeline, startNo, finalOrder } = buildTimeline(games, penalties);
  const meetingGames = groupMeetings(games);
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
      bestMeeting: pickMeeting(meetingResults(meetingGames, timeline, player), 1),
      worstMeeting: pickMeeting(meetingResults(meetingGames, timeline, player), -1)
    };
  });

  const byDay = [...groupBy(games, (game) => koreaDate(game.at))];
  const [date, dayGames] = maxBy(byDay, ([, played]) => played.length)!;
  const meetings = buildMeetings(meetingGames);
  const matchups = groupMatchups(games);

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
    teams: buildTeams(games, prevGames, matchups),
    rivalry: pickRivalry(matchups),
    streaks: buildStreaks(games),
    timeline,
    lock: buildThrone(timeline, startNo),
    titles: buildTitles({ games, days: byDay.length, summary }),
    perPlayer: summary
  };
}
