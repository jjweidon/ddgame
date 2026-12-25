export type Player = '잡' | '큐' | '지' | '머' | '웅';

export interface SourceGame {
  winningTeam?: string[];
  losingTeam?: string[];
  createdAt: Date | string;
}

export interface SourcePenalty {
  player: string;
  createdAt: Date | string;
}

/** 시간순으로 번호를 매긴 한 판 */
export interface NumberedGame {
  no: number;
  at: number;
  winners: Player[];
  losers: Player[];
}

export interface Rate {
  wins: number;
  total: number;
  winrate: number;
}

export interface Meeting {
  no: number;
  /** KST 날짜 (YYYY-MM-DD) */
  from: string;
  to: string;
  days: number;
  games: number;
  /** 그 만남에서 승률이 가장 높았던 사람 */
  best: { player: Player } & Rate;
}

export interface TeamResult extends Rate {
  key: string;
  players: Player[];
  prev: Rate | null;
  /** 이 팀이 가장 많이 맞붙은 상대. teams[0]이 이 팀 */
  rival: Rivalry;
}

export interface Rivalry {
  teams: [{ players: Player[]; wins: number }, { players: Player[]; wins: number }];
  total: number;
  games: Array<{ no: number; at: string; winner: 0 | 1 }>;
}

export interface Streak {
  player: Player;
  length: number;
  from: string;
  to: string;
}

export type Comfort =
  | { kind: 'after' | 'late'; winrate: number }
  | { kind: 'played'; games: number };

export interface TimelineEntry {
  no: number;
  at: string;
  winners: Player[];
  losers: Player[];
  /** 이 판 직후의 순위(1~5). 순위 집계 전이면 null */
  ranks: Record<Player, number> | null;
  rates: Record<Player, number>;
}

export interface Throne {
  /** 순위 집계가 시작되는 판 번호. 끝까지 조건을 못 채우면 null */
  startNo: number | null;
  /** 1위가 바뀐 판과 새 1위 */
  changes: Array<{ no: number; player: Player }>;
  /** 여기까지만 문질러 볼 수 있다. locked가 false면 이후를 느리게 자동 재생 */
  stopNo: number;
  locked: boolean;
}

export type TitleId =
  | 'comeback'
  | 'reign'
  | 'spurt'
  | 'daylight'
  | 'duo'
  | 'regular'
  | 'streak'
  | 'keeper';

export interface Title {
  id: TitleId;
  name: string;
  reason: string;
}

export interface PlayerSummary extends Rate {
  player: Player;
  rank: number;
  /** 실제 출전 수(패널티 제외) */
  played: number;
  prev: (Rate & { rank: number }) | null;
  partner: ({ player: Player } & Rate) | null;
  /** 같은 팀일 때 승률이 가장 낮은 사람 */
  worstPartner: ({ player: Player } & Rate) | null;
  nemesis: ({ player: Player } & Rate) | null;
  /** 상대 팀일 때 내 승률이 가장 높은 사람 */
  prey: ({ player: Player } & Rate) | null;
  winStreak: number;
  winRun: Streak;
  loseRun: Streak;
  /** 판 수·순승수·순위 변동을 함께 본 최고의 모임과 최악의 모임 */
  bestMeeting: MeetingResult | null;
  worstMeeting: MeetingResult | null;
  leadDays: number;
}

export interface MeetingResult extends Rate {
  /** KST 날짜 (YYYY-MM-DD) */
  from: string;
  to: string;
  /** 모임 시작과 끝의 순위. 순위 집계 전이면 null */
  rankFrom: number | null;
  rankTo: number | null;
  /** 모임 동안의 누적 승률 변화(%p) */
  change: number;
}

export interface Story {
  year: number;
  totals: {
    games: number;
    meetings: number;
    days: number;
    prevGames: number;
    busiestDay: { date: string; games: number };
  };
  meetings: Meeting[];
  teams: TeamResult[];
  rivalry: Rivalry | null;
  streaks: { win: Streak; lose: Streak; samePlayer: boolean; comfort: Comfort };
  timeline: TimelineEntry[];
  lock: Throne;
  titles: Record<Player, Title>;
  perPlayer: Record<Player, PlayerSummary>;
}
