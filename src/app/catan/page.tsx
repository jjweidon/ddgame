'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/components/AuthProvider';
import { getPlayerDisplayName } from '@/utils/playerNames';
import {
  getCatanSelectionAllowedRanks,
  getDefaultRankForNextCatanPlayer,
  validateCatanCompetitionRankEntries
} from '@/utils/catanCompetition';
import { RECORD_SUBMISSION_LOCK_MINUTES } from '@/constants/recordSubmission';
import Icon from '@/components/Icon';

type PlayerCode = '잡' | '큐' | '지' | '머' | '웅';

type CatanGame = {
  _id: string;
  createdAt: string;
  catanResult: {
    rankEntries: Array<{
      rank: number;
      players: PlayerCode[];
    }>;
  };
};

type CatanStats = {
  totalGames: number;
  playerStats: Array<{
    player: PlayerCode;
    totalPoints: number;
    totalGames: number;
    rankCounts: {
      1: number;
      2: number;
      3: number;
      4: number;
      5: number;
    };
    rank: number;
  }>;
};

const PLAYERS: PlayerCode[] = ['잡', '큐', '지', '머', '웅'];

type SaveResultRow = {
  player: PlayerCode;
  deltaPoints: number;
  previousPoints: number;
  newPoints: number;
  previousRank: number;
  newRank: number;
  previousGames: number;
  newGames: number;
};

type SaveResultModalData = {
  year: number;
  totalGamesBefore: number;
  totalGamesAfter: number;
  rankEntries: Array<{ rank: number; players: PlayerCode[] }>;
  rows: SaveResultRow[];
};

const formatSignedPoints = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function CatanPage() {
  const { fetchWithLogin } = useAuth();
  const [selectedPlayers, setSelectedPlayers] = useState<PlayerCode[]>([]);
  const [playerRanks, setPlayerRanks] = useState<Record<PlayerCode, number>>({
    잡: 1,
    큐: 1,
    지: 1,
    머: 1,
    웅: 1
  });
  const [games, setGames] = useState<CatanGame[]>([]);
  const [stats, setStats] = useState<CatanStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editingGameId, setEditingGameId] = useState<string | null>(null);
  const [editingPlayerRanks, setEditingPlayerRanks] = useState<Record<string, number>>({});
  const [historyEditMode, setHistoryEditMode] = useState<boolean>(false);
  const [saveResultModal, setSaveResultModal] = useState<SaveResultModalData | null>(null);

  const selectedCount = selectedPlayers.length;

  const groupedRankEntries = useMemo(() => {
    const rankMap = new Map<number, PlayerCode[]>();
    selectedPlayers.forEach((player) => {
      const rank = playerRanks[player];
      if (!rankMap.has(rank)) rankMap.set(rank, []);
      rankMap.get(rank)?.push(player);
    });
    return Array.from(rankMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([rank, players]) => ({ rank, players }));
  }, [selectedPlayers, playerRanks]);

  const getAvailableRanksForIndex = (index: number): number[] =>
    getCatanSelectionAllowedRanks(selectedPlayers, playerRanks, index);

  const getRankTextColorClass = (rank: number): string => {
    if (rank === 1) return 'text-lime-400';
    if (rank === 2) return 'text-emerald-400';
    if (rank === 3) return 'text-amber-400';
    if (rank === 4) return 'text-orange-400';
    return 'text-rose-400';
  };

  const getRankBorderColorClass = (rank: number): string => {
    if (rank === 1) return 'border-lime-400';
    if (rank === 2) return 'border-emerald-400';
    if (rank === 3) return 'border-amber-400';
    if (rank === 4) return 'border-orange-400';
    return 'border-rose-400';
  };

  const getCurrentYear = () => {
    const now = new Date();
    const koreaTime = new Date(now.getTime() + 9 * 60 * 60 * 1000);
    return koreaTime.getFullYear();
  };

  const fetchCatanData = async (): Promise<CatanStats | null> => {
    try {
      const year = getCurrentYear();
      const response = await fetch(`/api/catan?year=${year}`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '카탄 데이터를 불러오지 못했습니다.');
      }
      setGames(data.data.games || []);
      const nextStats = (data.data.stats || null) as CatanStats | null;
      setStats(nextStats);
      return nextStats;
    } catch (fetchError: any) {
      setError(fetchError.message || '카탄 데이터를 불러오지 못했습니다.');
      return null;
    }
  };

  useEffect(() => {
    fetchCatanData();
  }, []);

  useEffect(() => {
    if (!error && !success) return;
    const timer = setTimeout(() => {
      setError(null);
      setSuccess(null);
    }, 2500);
    return () => clearTimeout(timer);
  }, [error, success]);

  useEffect(() => {
    if (selectedPlayers.length === 0) return;

    setPlayerRanks((prev) => {
      const next = { ...prev };
      let changed = false;

      selectedPlayers.forEach((player, index) => {
        const allowed = getCatanSelectionAllowedRanks(selectedPlayers, next, index);

        if (!allowed.includes(next[player])) {
          next[player] = allowed[allowed.length - 1];
          changed = true;
        }
      });

      return changed ? next : prev;
    });
  }, [selectedPlayers, playerRanks]);

  const togglePlayer = (player: PlayerCode) => {
    setSelectedPlayers((prev) => {
      if (prev.includes(player)) {
        return prev.filter((p) => p !== player);
      }
      if (prev.length >= 5) return prev;

      // 선택 순서 기반 자동 순위: 경쟁 순위(동점 블록 다음 자리)
      const nextRank = getDefaultRankForNextCatanPlayer(prev, playerRanks);
      setPlayerRanks((old) => ({ ...old, [player]: nextRank }));
      return [...prev, player];
    });
  };

  const resetForm = () => {
    setSelectedPlayers([]);
    setPlayerRanks({ 잡: 1, 큐: 1, 지: 1, 머: 1, 웅: 1 });
  };

  const handleSubmit = async () => {
    setError(null);
    setSuccess(null);

    if (selectedCount < 3 || selectedCount > 5) {
      setError('카탄 참여 인원은 3명~5명이어야 합니다.');
      return;
    }

    if (!groupedRankEntries.some((entry) => entry.rank === 1)) {
      setError('반드시 1위를 지정해야 합니다.');
      return;
    }

    const competitionCheck = validateCatanCompetitionRankEntries(groupedRankEntries);
    if (!competitionCheck.ok) {
      setError(competitionCheck.error);
      return;
    }

    const prevStatsSnapshot = stats ? (JSON.parse(JSON.stringify(stats)) as CatanStats) : null;
    const participants = [...selectedPlayers];
    const rankEntriesSnapshot = groupedRankEntries.map((e) => ({
      rank: e.rank,
      players: [...e.players]
    }));
    const year = getCurrentYear();

    setLoading(true);
    try {
      const requestRecordSave = async (overridePassword?: string) => {
        return fetchWithLogin('/api/catan', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rankEntries: groupedRankEntries,
            overridePassword
          })
        });
      };

      let response = await requestRecordSave();
      let data = await response.json();

      if (!response.ok && data.requiresPassword) {
        const password = window.prompt(`최근 ${RECORD_SUBMISSION_LOCK_MINUTES}분 이내 기록이 있습니다. 관리자 비밀번호를 입력하세요.`);
        if (!password) {
          throw new Error(data.error || '비밀번호 입력이 취소되었습니다.');
        }
        response = await requestRecordSave(password);
        data = await response.json();
      }

      if (!response.ok) {
        throw new Error(data.error || '카탄 기록 저장에 실패했습니다.');
      }
      resetForm();
      const newStats = await fetchCatanData();

      if (newStats) {
        const getPlayerRow = (s: CatanStats, p: PlayerCode) =>
          s.playerStats.find((x) => x.player === p);

        const rows: SaveResultRow[] = participants.map((player) => {
          const prev = prevStatsSnapshot ? getPlayerRow(prevStatsSnapshot, player) : undefined;
          const next = getPlayerRow(newStats, player);
          const previousPoints = prev?.totalPoints ?? 0;
          const newPoints = next?.totalPoints ?? 0;
          const previousRank = prev?.rank ?? 5;
          const newRank = next?.rank ?? 5;
          return {
            player,
            deltaPoints: newPoints - previousPoints,
            previousPoints,
            newPoints,
            previousRank,
            newRank,
            previousGames: prev?.totalGames ?? 0,
            newGames: next?.totalGames ?? 0
          };
        });

        setSaveResultModal({
          year,
          totalGamesBefore: prevStatsSnapshot?.totalGames ?? 0,
          totalGamesAfter: newStats.totalGames,
          rankEntries: rankEntriesSnapshot,
          rows
        });
      } else {
        setSuccess('카탄 기록이 저장되었습니다.');
      }
    } catch (submitError: any) {
      setError(submitError.message || '카탄 기록 저장에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const startEditGame = (game: CatanGame) => {
    const rankMap: Record<string, number> = {};
    game.catanResult.rankEntries.forEach((entry) => {
      entry.players.forEach((player) => {
        rankMap[player] = entry.rank;
      });
    });
    setEditingPlayerRanks(rankMap);
    setEditingGameId(game._id);
  };

  const cancelEditGame = () => {
    setEditingGameId(null);
    setEditingPlayerRanks({});
  };

  const buildRankEntriesFromEditMap = () => {
    const rankMap = new Map<number, PlayerCode[]>();
    Object.entries(editingPlayerRanks).forEach(([player, rank]) => {
      const playerCode = player as PlayerCode;
      if (!rankMap.has(rank)) rankMap.set(rank, []);
      rankMap.get(rank)?.push(playerCode);
    });
    return Array.from(rankMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([rank, players]) => ({ rank, players }));
  };

  const handleSaveEditGame = async (gameId: string) => {
    try {
      const rankEntries = buildRankEntriesFromEditMap();
      const competitionCheck = validateCatanCompetitionRankEntries(rankEntries);
      if (!competitionCheck.ok) {
        setError(competitionCheck.error);
        return;
      }
      const response = await fetchWithLogin(`/api/catan/${gameId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rankEntries })
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '카탄 기록 수정에 실패했습니다.');
      }
      setSuccess('카탄 기록이 수정되었습니다.');
      cancelEditGame();
      fetchCatanData();
    } catch (editError: any) {
      setError(editError.message || '카탄 기록 수정에 실패했습니다.');
    }
  };

  const handleDeleteGame = async (gameId: string) => {
    if (!confirm('이 카탄 기록을 삭제하시겠습니까?')) return;
    try {
      const response = await fetchWithLogin(`/api/catan/${gameId}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || '카탄 기록 삭제에 실패했습니다.');
      }
      setSuccess('카탄 기록이 삭제되었습니다.');
      if (editingGameId === gameId) {
        cancelEditGame();
      }
      fetchCatanData();
    } catch (deleteError: any) {
      setError(deleteError.message || '카탄 기록 삭제에 실패했습니다.');
    }
  };

  return (
    <main className="min-h-screen bg-page py-8 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl sm:text-4xl font-bold text-foreground tracking-tight">뚱팸 카탄</h1>
            <p className="text-sm text-muted mt-1">카탄 플레이 결과를 기록합니다.</p>
          </div>
          <Link
            href="/"
            className="px-4 py-2 rounded-lg text-sm text-foreground hover:bg-surface-hover border border-border"
          >
            홈으로
          </Link>
        </div>

        <section className="bg-surface rounded-lg border border-border p-5 space-y-5">
          <h2 className="text-xl font-semibold text-foreground">카탄 기록 추가</h2>

          <div>
            <p className="text-sm text-muted mb-2">참여자 선택 ({selectedCount}/5)</p>
            <div className="grid grid-cols-5 gap-2">
              {PLAYERS.map((player) => {
                const selected = selectedPlayers.includes(player);
                return (
                  <button
                    key={player}
                    type="button"
                    onClick={() => togglePlayer(player)}
                    className={`h-10 rounded-lg text-sm font-semibold ${selected ? 'bg-accent-gradient text-white' : 'border border-border text-foreground hover:bg-surface-hover'}`}
                  >
                    {getPlayerDisplayName(player)}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-sm text-muted mb-2">플레이어별 순위 기록</p>
            <div className="space-y-2">
              {selectedPlayers.map((player, index) => (
                <div key={player} className="flex items-center justify-center gap-6 bg-surface-hover rounded-lg px-3 py-2">
                  <select
                    value={playerRanks[player]}
                    onChange={(e) => {
                      const nextRank = Number(e.target.value);
                      const allowed = getAvailableRanksForIndex(index);
                      if (!allowed.includes(nextRank)) return;
                      setPlayerRanks((prev) => ({ ...prev, [player]: nextRank }));
                    }}
                    className={`bg-surface border border-border rounded-md px-2 py-1 text-sm font-semibold ${getRankTextColorClass(playerRanks[player])}`}
                  >
                    {getAvailableRanksForIndex(index).map((rank) => (
                      <option key={rank} value={rank} className={getRankTextColorClass(rank)}>
                        {rank}위
                      </option>
                    ))}
                  </select>
                  <span className="font-semibold text-foreground min-w-16 text-left">
                    {getPlayerDisplayName(player)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={loading}
            className="w-full bg-accent-gradient text-white font-semibold py-3 rounded-lg disabled:opacity-50"
          >
            {loading ? '저장 중...' : '카탄 결과 저장'}
          </button>
        </section>

        <section className="bg-surface rounded-lg border border-border p-5">
          <h2 className="text-xl font-semibold text-foreground mb-3">카탄 개인 통계</h2>
          {!stats ? (
            <p className="text-sm text-muted">통계를 불러오는 중...</p>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-muted">총 게임 수: {stats.totalGames}</p>
              {stats.playerStats.map((player, index) => {
                let displayRank = index + 1;
                if (index > 0 && stats.playerStats[index - 1].totalPoints === player.totalPoints) {
                  let back = index - 1;
                  while (back > 0 && stats.playerStats[back - 1].totalPoints === player.totalPoints) {
                    back--;
                  }
                  displayRank = back + 1;
                }
                return (
                <div key={player.player} className="bg-surface-hover rounded-lg px-3 py-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-foreground">
                      {displayRank}위 {getPlayerDisplayName(player.player)}
                    </span>
                    <span className="text-xl font-bold text-accent inline-flex items-center">
                      <span className="mr-3"><Icon name="trophy" className="inline-block w-[1em] h-[1em]" strokeWidth={1.75} /></span>
                      <span>{player.totalPoints}</span>
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap gap-3 text-xs">
                    <span className="text-muted">총 {player.totalGames}회</span>
                    {player.rankCounts[1] > 0 && <span className={getRankTextColorClass(1)}>1위 {player.rankCounts[1]}</span>}
                    {player.rankCounts[2] > 0 && <span className={getRankTextColorClass(2)}>2위 {player.rankCounts[2]}</span>}
                    {player.rankCounts[3] > 0 && <span className={getRankTextColorClass(3)}>3위 {player.rankCounts[3]}</span>}
                    {player.rankCounts[4] > 0 && <span className={getRankTextColorClass(4)}>4위 {player.rankCounts[4]}</span>}
                    {player.rankCounts[5] > 0 && <span className={getRankTextColorClass(5)}>5위 {player.rankCounts[5]}</span>}
                  </div>
                </div>
              )})}
            </div>
          )}
        </section>

        <section className="bg-surface rounded-lg border border-border p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-semibold text-foreground">카탄 히스토리</h2>
            <button
              type="button"
              onClick={() =>
                setHistoryEditMode((prev) => {
                  const next = !prev;
                  if (!next) {
                    cancelEditGame();
                  }
                  return next;
                })
              }
              className={`p-2 rounded-md border transition-colors duration-200 ${
                historyEditMode
                  ? 'bg-accent-gradient text-white border-0 shadow-sm'
                  : 'border-border text-muted hover:text-foreground hover:bg-surface-hover'
              }`}
              title="히스토리 편집"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path d="M17.414 2.586a2 2 0 010 2.828l-9.9 9.9a1 1 0 01-.42.243l-4 1a1 1 0 01-1.213-1.213l1-4a1 1 0 01.243-.42l9.9-9.9a2 2 0 012.828 0zM15 5l-1-1-9.193 9.193-.5 2 2-.5L15 5z" />
              </svg>
            </button>
          </div>
          {games.length === 0 ? (
            <p className="text-sm text-muted">아직 기록이 없습니다.</p>
          ) : (
            <div className="space-y-3">
              {games.slice(0, 15).map((game) => (
                <div key={game._id} className="rounded-lg border border-border p-3">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-xs text-muted">
                      {new Date(game.createdAt).toLocaleString()}
                    </div>
                    {(historyEditMode || editingGameId === game._id) && (
                      <div className="flex items-center gap-2">
                        {editingGameId === game._id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleSaveEditGame(game._id)}
                            className="px-2 py-1 text-xs rounded-md bg-accent-gradient text-white"
                          >
                            저장
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditGame}
                            className="px-2 py-1 text-xs rounded-md border border-border text-foreground"
                          >
                            취소
                          </button>
                        </>
                        ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => startEditGame(game)}
                            className="px-2 py-1 text-xs rounded-md border border-border text-foreground"
                          >
                            수정
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteGame(game._id)}
                            className="px-2 py-1 text-xs rounded-md border border-rose-300 text-rose-600"
                          >
                            삭제
                          </button>
                        </>
                        )}
                      </div>
                    )}
                  </div>
                  {editingGameId === game._id ? (
                    <div className="space-y-2">
                      {Object.entries(editingPlayerRanks).map(([player, rank]) => (
                        <div key={`${game._id}-${player}`} className="flex items-center justify-between bg-surface-hover rounded-md px-2 py-2">
                          <span className="text-sm font-medium text-foreground">
                            {getPlayerDisplayName(player)}
                          </span>
                          <select
                            value={rank}
                            onChange={(e) =>
                              setEditingPlayerRanks((prev) => ({
                                ...prev,
                                [player]: Number(e.target.value)
                              }))
                            }
                            className="bg-surface border border-border rounded-md px-2 py-1 text-sm"
                          >
                            {[1, 2, 3, 4, 5].map((r) => (
                              <option key={r} value={r}>
                                {r}위
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {game.catanResult.rankEntries
                        .sort((a, b) => a.rank - b.rank)
                        .map((entry) => (
                          <span
                            key={`${game._id}-${entry.rank}`}
                            className={`text-sm bg-surface-hover rounded-md px-2 py-1 border ${getRankBorderColorClass(entry.rank)}`}
                          >
                            {entry.rank}위: {entry.players.join(', ')}
                          </span>
                        ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {error && (
        <div className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 animate-fadeIn">
          <div className="rounded-lg border border-rose-300/70 bg-rose-100/20 backdrop-blur-sm px-6 py-4 text-center text-sm font-medium text-rose-400 shadow-lg">
            {error}
          </div>
        </div>
      )}
      {success && (
        <div className="fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 animate-fadeIn">
          <div className="rounded-lg border border-emerald-300/70 bg-emerald-100/20 backdrop-blur-sm px-6 py-4 text-center text-sm font-medium text-emerald-400 shadow-lg">
            {success}
          </div>
        </div>
      )}

      {saveResultModal && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 dark:bg-black/70 px-4 py-6 animate-fadeIn"
          role="dialog"
          aria-modal="true"
          aria-labelledby="catan-save-result-title"
          onClick={() => setSaveResultModal(null)}
        >
          <div
            className="bg-surface border border-border rounded-xl shadow-xl max-w-md w-full max-h-[min(90vh,32rem)] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-5 pb-3 border-b border-border">
              <h2 id="catan-save-result-title" className="text-lg font-semibold text-foreground">
                기록이 반영되었습니다
              </h2>
              <p className="text-sm text-muted mt-1">
                {saveResultModal.year}년 카탄 누적{' '}
                <span className="font-medium text-foreground">{saveResultModal.totalGamesAfter}</span>
                경기
                {saveResultModal.totalGamesBefore !== saveResultModal.totalGamesAfter && (
                  <span className="text-muted">
                    {' '}
                    (이전 {saveResultModal.totalGamesBefore}경기)
                  </span>
                )}
              </p>
            </div>

            <div className="px-5 py-3 border-b border-border bg-surface-hover/50">
              <p className="text-xs font-medium text-muted uppercase tracking-wide mb-2">이번 기록</p>
              <div className="flex flex-wrap gap-2">
                {saveResultModal.rankEntries
                  .slice()
                  .sort((a, b) => a.rank - b.rank)
                  .map((entry) => (
                    <span
                      key={entry.rank}
                      className={`text-xs font-semibold rounded-md px-2 py-1 border ${getRankBorderColorClass(entry.rank)} bg-surface`}
                    >
                      {entry.rank}위: {entry.players.map((p) => getPlayerDisplayName(p)).join(', ')}
                    </span>
                  ))}
              </div>
            </div>

            <div className="px-5 py-3 overflow-y-auto flex-1 space-y-2">
              <p className="text-xs font-medium text-muted uppercase tracking-wide">플레이어별 변화</p>
              {saveResultModal.rows.map((row) => (
                <div
                  key={row.player}
                  className="rounded-lg border border-border bg-surface-hover/40 px-3 py-2.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-foreground">
                      {getPlayerDisplayName(row.player)}
                    </span>
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        row.deltaPoints > 0
                          ? 'text-emerald-500'
                          : row.deltaPoints < 0
                            ? 'text-rose-500'
                            : 'text-muted'
                      }`}
                    >
                      {formatSignedPoints(row.deltaPoints)}점
                    </span>
                  </div>
                  <div className="text-xs text-muted flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      총점{' '}
                      <span className="text-foreground font-medium tabular-nums">{row.previousPoints}</span>
                      {' → '}
                      <span className="text-foreground font-medium tabular-nums">{row.newPoints}</span>
                    </span>
                    <span>
                      참여{' '}
                      <span className="text-foreground font-medium tabular-nums">{row.previousGames}</span>
                      {' → '}
                      <span className="text-foreground font-medium tabular-nums">{row.newGames}</span>회
                    </span>
                  </div>
                  <div className="text-xs text-muted">
                    순위{' '}
                    <span className="text-foreground font-medium">{row.previousRank}위</span>
                    {' → '}
                    <span className="text-foreground font-medium">{row.newRank}위</span>
                    {row.previousRank === row.newRank && (
                      <span className="text-muted"> (동일)</span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="px-5 py-4 border-t border-border">
              <button
                type="button"
                onClick={() => setSaveResultModal(null)}
                className="w-full py-2.5 rounded-lg bg-accent-gradient text-white text-sm font-semibold hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
