import { PLAYERS } from '../teamOrder';
import { NumberedGame, Player, Rate, SourceGame, SourcePenalty } from './types';

export const RECAP_PLAYERS = PLAYERS as Player[];

/** 조건별 승률을 비교할 때 양쪽에 필요한 최소 판 수 */
export const MIN_SAMPLE = 20;

const KST_OFFSET = 9 * 60 * 60 * 1000;
const toKorea = (at: number) => new Date(at + KST_OFFSET);

export const koreaDate = (at: number): string => toKorea(at).toISOString().slice(0, 10);
export const koreaHour = (at: number): number => toKorea(at).getUTCHours();

export const makeRate = (wins: number, total: number): Rate => ({
  wins,
  total,
  winrate: total > 0 ? (wins / total) * 100 : 0
});

export const rateOf = (games: NumberedGame[], player: Player): Rate =>
  makeRate(games.filter((game) => game.winners.includes(player)).length, games.length);

export const hasPlayer = (game: NumberedGame, player: Player) =>
  game.winners.includes(player) || game.losers.includes(player);

export const isTeammate = (game: NumberedGame, a: Player, b: Player) =>
  [game.winners, game.losers].some((team) => team.includes(a) && team.includes(b));

export const isOpponent = (game: NumberedGame, a: Player, b: Player) =>
  hasPlayer(game, a) && hasPlayer(game, b) && !isTeammate(game, a, b);

export const numberGames = (games: SourceGame[]): NumberedGame[] =>
  games
    .filter((game) => game.winningTeam?.length === 2 && game.losingTeam?.length === 2)
    .map((game) => ({
      at: new Date(game.createdAt).getTime(),
      winners: [...(game.winningTeam as Player[])],
      losers: [...(game.losingTeam as Player[])]
    }))
    .sort((a, b) => a.at - b.at)
    .map((game, index) => ({ no: index + 1, ...game }));

export const sortPenalties = (penalties: SourcePenalty[]) =>
  penalties
    .map((penalty) => ({ player: penalty.player as Player, at: new Date(penalty.createdAt).getTime() }))
    .sort((a, b) => a.at - b.at);

export const perPlayer = <T>(make: (player: Player) => T): Record<Player, T> =>
  Object.fromEntries(RECAP_PLAYERS.map((player) => [player, make(player)])) as Record<Player, T>;

/** 가장 큰 값을 가진 항목. 동률이면 앞의 것 */
export const maxBy = <T>(items: T[], score: (item: T) => number): T | null =>
  items.reduce<T | null>((best, item) => (best === null || score(item) > score(best) ? item : best), null);
