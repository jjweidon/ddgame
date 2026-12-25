import { readFile } from 'fs/promises';
import path from 'path';
import { ImageResponse } from 'next/og';
import { CHIPS, FELT, GOLD } from '@/components/recap/2026/theme';
import { loadStory2026 } from '@/server/recap2026';
import { getPlayerDisplayName } from '@/utils/playerNames';
import { CardStat, cardStats } from '@/components/recap/2026/cardStats';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
// 이미지 렌더링이 무료 플랜 기본 제한(10초)을 넘길 수 있다
export const maxDuration = 60;

const FONT_DIR = path.join(process.cwd(), 'src/components/recap/2026/fonts');
const PAPER = '#F4ECDC';
const INK = '#1A1A1A';
const DIM = '#C3D0C6';

function CardChip({ player, size }: { player: Player; size: number }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        borderRadius: size,
        background: CHIPS[player].color,
        border: `${size * 0.09}px dashed #FFFFFF`,
        boxShadow: `0 0 0 ${size * 0.035}px ${CHIPS[player].color}`,
        color: INK,
        fontSize: size * 0.42,
        fontWeight: 900
      }}
    >
      {CHIPS[player].initial}
    </div>
  );
}

function Stat({ stat, bad }: { stat: CardStat; bad: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '50%',
        padding: '22px 28px 24px',
        background: bad ? 'rgba(26,26,26,.07)' : 'rgba(255,255,255,.6)'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 27, opacity: 0.7 }}>
        <span style={{ marginRight: 10, fontSize: 20, color: bad ? '#D64545' : '#1F9D5C' }}>{bad ? '▼' : '▲'}</span>
        {stat.label}
      </div>
      <div style={{ display: 'flex', marginTop: 4, fontSize: 50, fontWeight: 900, letterSpacing: -1 }}>{stat.value}</div>
      <div style={{ display: 'flex', marginTop: 2, fontSize: 28, opacity: 0.7 }}>{stat.detail || ' '}</div>
    </div>
  );
}

function PersonalPanel({ story, player }: { story: Story; player: Player }) {
  const title = story.titles[player];
  const stats = cardStats(story, player);
  const color = CHIPS[player].color;
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        padding: 14,
        borderRadius: 56,
        background: color,
        boxShadow: '0 0 0 4px rgba(255,255,255,.35)'
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          overflow: 'hidden',
          borderRadius: 44,
          background: `linear-gradient(140deg, #FBE3E1 0%, ${PAPER} 28%, #E4F3E6 58%, #DDEBFA 82%, #F6E4F4 100%)`,
          color: INK
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', padding: '34px 44px 30px', background: color, color: '#FFFFFF' }}>
          <div style={{ display: 'flex', padding: 6, borderRadius: 60, background: '#FFFFFF' }}>
            <CardChip player={player} size={84} />
          </div>
          <span style={{ marginLeft: 22, fontSize: 48, fontWeight: 900 }}>{getPlayerDisplayName(player)}</span>
          <span style={{ marginLeft: 'auto', fontSize: 28, fontWeight: 900, letterSpacing: 5 }}>{`SEQUENCE ${story.year}`}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '34px 44px 0' }}>
          <div style={{ display: 'flex', fontSize: 104, fontWeight: 900, letterSpacing: -4 }}>{title.name}</div>
          <div style={{ display: 'flex', marginTop: 6, fontSize: 36, opacity: 0.75 }}>{title.reason}</div>
        </div>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            margin: '30px 40px 0',
            padding: '24px 36px',
            borderRadius: 30,
            background: INK,
            color: PAPER
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 104, fontWeight: 900, lineHeight: 1, letterSpacing: -3 }}>{stats.winrate}</span>
            <span style={{ marginTop: 6, fontSize: 26, opacity: 0.6 }}>승률</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginLeft: 'auto', fontSize: 30 }}>
            <span style={{ color: GOLD, fontSize: 40, fontWeight: 900 }}>{`최종 ${stats.rank}`}</span>
            <span style={{ opacity: 0.85 }}>{stats.record}</span>
            <span style={{ opacity: 0.85 }}>{stats.versus}</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', padding: '24px 40px 40px' }}>
          {stats.pairs.map(([good, bad]) => (
            <div
              key={good.label}
              style={{
                display: 'flex',
                marginTop: 16,
                overflow: 'hidden',
                borderRadius: 26,
                border: '2px solid rgba(26,26,26,.12)'
              }}
            >
              <Stat stat={good} bad={false} />
              <Stat stat={bad} bad />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StandingsPanel({ story }: { story: Story }) {
  const standings = [...RECAP_PLAYERS].sort((a, b) => story.perPlayer[a].rank - story.perPlayer[b].rank);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <div style={{ display: 'flex', marginBottom: 34, fontSize: 84, fontWeight: 900, letterSpacing: -3 }}>
        다섯 명의 한 해
      </div>
      {standings.map((player) => (
        <div
          key={player}
          style={{
            display: 'flex',
            alignItems: 'center',
            padding: '19px 0',
            borderTop: '3px solid rgba(26,26,26,.16)'
          }}
        >
          <CardChip player={player} size={92} />
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, marginLeft: 26 }}>
            <span style={{ fontSize: 44, fontWeight: 900 }}>{getPlayerDisplayName(player)}</span>
            <span style={{ fontSize: 34 }}>{story.titles[player].name}</span>
          </div>
          <span style={{ fontSize: 52, fontWeight: 900 }}>{`${story.perPlayer[player].winrate.toFixed(1)}%`}</span>
        </div>
      ))}
    </div>
  );
}

// GET: 공유용 요약 카드 이미지 (1080×1920)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const player = RECAP_PLAYERS.find((candidate) => candidate === searchParams.get('player'));

    const [story, black, semiBold] = await Promise.all([
      loadStory2026(),
      readFile(path.join(FONT_DIR, 'PretendardCard-Black.woff')),
      readFile(path.join(FONT_DIR, 'PretendardCard-SemiBold.woff'))
    ]);
    if (!story) return new Response('2026년 게임 데이터가 없습니다.', { status: 404 });

    const { games, meetings } = story.totals;

    return new ImageResponse(
      (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            height: '100%',
            padding: player ? '90px 64px 80px' : '110px 80px 100px',
            background: FELT,
            color: '#F7F3EA',
            fontFamily: 'Pretendard',
            fontWeight: 600
          }}
        >
          {player ? (
            <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', fontSize: 44 }}>
              <span style={{ color: DIM }}>시퀀스 2026</span>
              <span style={{ fontWeight: 900 }}>{`${games}판 · ${meetings}번 모임`}</span>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', fontSize: 46, color: DIM }}>시퀀스 2026</div>
              <div style={{ display: 'flex', alignItems: 'flex-end', fontWeight: 900 }}>
                <span style={{ fontSize: 400, lineHeight: 1, letterSpacing: -20 }}>{String(games)}</span>
                <span style={{ margin: '0 0 48px 28px', fontSize: 100 }}>판</span>
              </div>
              <div style={{ display: 'flex', fontSize: 46 }}>{`${meetings}번 모여서 다섯이 함께`}</div>
            </div>
          )}

          {player ? (
            <PersonalPanel story={story} player={player} />
          ) : (
            <div
              style={{
                display: 'flex',
                padding: '60px 56px 34px',
                borderRadius: 44,
                background: PAPER,
                color: INK
              }}
            >
              <StandingsPanel story={story} />
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'absolute', left: 40, right: 40, top: 48, height: 14, background: GOLD }} />
              {RECAP_PLAYERS.map((member) => (
                <div key={member} style={{ display: 'flex', margin: '0 14px' }}>
                  <CardChip player={member} size={110} />
                </div>
              ))}
            </div>
          </div>
        </div>
      ),
      {
        width: 1080,
        height: 1920,
        // 카드는 보는 사람별 6종류뿐이라 CDN에 두고 쓴다. 기록이 바뀌면 길어야 10분 뒤 반영
        headers: { 'cache-control': 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400' },
        fonts: [
          { name: 'Pretendard', data: black, weight: 900, style: 'normal' },
          { name: 'Pretendard', data: semiBold, weight: 600, style: 'normal' }
        ]
      }
    );
  } catch (error) {
    console.error('2026 Recap 카드 생성 오류:', error);
    return new Response('카드를 만드는 중 오류가 발생했습니다.', { status: 500 });
  }
}
