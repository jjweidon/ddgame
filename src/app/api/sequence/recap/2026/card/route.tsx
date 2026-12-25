import { readFile } from 'fs/promises';
import path from 'path';
import { ImageResponse } from 'next/og';
import { CHIPS, FELT, GOLD } from '@/components/recap/2026/theme';
import { loadStory2026 } from '@/server/recap2026';
import { getPlayerDisplayName } from '@/utils/playerNames';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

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

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        padding: '26px 0',
        borderTop: '3px solid rgba(26,26,26,.16)',
        fontSize: 42
      }}
    >
      <span>{label}</span>
      <span style={{ fontWeight: 900 }}>{value}</span>
    </div>
  );
}

function PersonalPanel({ story, player }: { story: Story; player: Player }) {
  const me = story.perPlayer[player];
  const title = story.titles[player];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'center', fontSize: 52, fontWeight: 900 }}>
        <CardChip player={player} size={110} />
        <span style={{ marginLeft: 26 }}>{getPlayerDisplayName(player)}</span>
      </div>
      <div style={{ display: 'flex', marginTop: 36, fontSize: 128, fontWeight: 900, letterSpacing: -5 }}>
        {title.name}
      </div>
      <div style={{ display: 'flex', margin: '16px 0 44px', fontSize: 40 }}>{title.reason}</div>
      <Row label="승률" value={`${me.winrate.toFixed(1)}%`} />
      {me.partner && (
        <Row
          label="최고의 파트너"
          value={`${getPlayerDisplayName(me.partner.player)} ${Math.round(me.partner.winrate)}%`}
        />
      )}
      <Row label="최장 연승" value={`${me.winStreak}연승`} />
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

const readCount = (value: string | null) => {
  const count = Number(value);
  return Number.isInteger(count) && count >= 0 && count <= 3 ? count : 0;
};

// GET: 공유용 요약 카드 이미지 (1080×1920)
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const player = RECAP_PLAYERS.find((candidate) => candidate === searchParams.get('player'));
    const asked = readCount(searchParams.get('asked'));
    const hits = Math.min(asked, readCount(searchParams.get('hits')));

    const [story, black, semiBold] = await Promise.all([
      loadStory2026(),
      readFile(path.join(FONT_DIR, 'PretendardCard-Black.woff')),
      readFile(path.join(FONT_DIR, 'PretendardCard-SemiBold.woff'))
    ]);
    if (!story) return new Response('2026년 게임 데이터가 없습니다.', { status: 404 });

    const { games, meetings } = story.totals;
    const footer = asked > 0 ? `예측 ${asked}개 중 ${hits}개 적중` : '';

    return new ImageResponse(
      (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            height: '100%',
            padding: '110px 80px 100px',
            background: FELT,
            color: '#F7F3EA',
            fontFamily: 'Pretendard',
            fontWeight: 600
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', fontSize: 46, color: DIM }}>시퀀스 2026</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', fontWeight: 900 }}>
              <span style={{ fontSize: 400, lineHeight: 1, letterSpacing: -20 }}>{String(games)}</span>
              <span style={{ margin: '0 0 48px 28px', fontSize: 100 }}>판</span>
            </div>
            <div style={{ display: 'flex', fontSize: 46 }}>{`${meetings}번 만나서, 다섯이 함께`}</div>
          </div>

          <div
            style={{
              display: 'flex',
              padding: '60px 56px 34px',
              borderRadius: 44,
              background: PAPER,
              color: INK,
              boxShadow: '0 30px 60px rgba(0,0,0,.35)'
            }}
          >
            {player ? <PersonalPanel story={story} player={player} /> : <StandingsPanel story={story} />}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
              <div style={{ position: 'absolute', left: 40, right: 40, top: 48, height: 14, background: GOLD }} />
              {RECAP_PLAYERS.map((member) => (
                <div key={member} style={{ display: 'flex', margin: '0 14px' }}>
                  <CardChip player={member} size={110} />
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', height: 60, marginTop: 34, fontSize: 42, color: DIM }}>{footer}</div>
          </div>
        </div>
      ),
      {
        width: 1080,
        height: 1920,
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
