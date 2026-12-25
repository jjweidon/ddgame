'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RECAP_PLAYERS } from '@/utils/recap2026/base';
import { Player, Story } from '@/utils/recap2026/types';
import { Board } from './Board';
import { Guesses, RecapProvider, RecapValue, Viewer } from './context';
import { recapFont } from './font';
import { useReducedMotion } from './hooks';
import { Button, Chip, cx } from './kit';
import { FireIce } from './scenes/FireIce';
import { Finale } from './scenes/Finale';
import { Me } from './scenes/Me';
import { Opening } from './scenes/Opening';
import { Teams } from './scenes/Teams';
import { Throne } from './scenes/Throne';
import { YearGames } from './scenes/YearGames';
import { getSound, vibrate } from './sound';
import styles from './recap.module.css';

const YEAR = 2026;
const RELEASE_AT = Date.parse(`${YEAR + 1}-01-01T00:00:00+09:00`);
const SAVE_KEY = `recap${YEAR}:progress`;
const EXIT = '/sequence/hall-of-fame';
const CHAPTERS = [YearGames, Teams, FireIce, Throne, Me];
const FINALE = CHAPTERS.length + 1;

interface Progress {
  viewer: Viewer | null;
  /** 0 오프닝, 1~5 챕터, 6 피날레 */
  step: number;
  guesses: Guesses;
}

const EMPTY: Progress = { viewer: null, step: 0, guesses: {} };

function readProgress(): Progress {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as Partial<Progress> | null;
    const viewer = saved?.viewer;
    if (!viewer || (viewer !== 'guest' && !RECAP_PLAYERS.includes(viewer as Player))) return EMPTY;
    const step = Number.isInteger(saved.step) ? Math.min(FINALE, Math.max(1, saved.step!)) : 1;
    return { viewer, step, guesses: saved.guesses ?? {} };
  } catch {
    return EMPTY;
  }
}

function writeProgress(progress: Progress) {
  try {
    if (progress.viewer) localStorage.setItem(SAVE_KEY, JSON.stringify(progress));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    // 저장이 막혀 있으면 이어 보기만 안 될 뿐이라 무시한다
  }
}

function Stage({ children }: { children: React.ReactNode }) {
  return (
    <main className={cx(styles.root, recapFont.variable)}>
      <div className={styles.stage}>{children}</div>
    </main>
  );
}

function CloseLink() {
  return (
    <Link href={EXIT} className={styles.iconButton} aria-label="닫기">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </Link>
  );
}

function MuteButton() {
  const [muted, setMuted] = useState(() => getSound().muted);
  return (
    <button
      type="button"
      className={styles.iconButton}
      aria-label={muted ? '소리 켜기' : '소리 끄기'}
      onClick={() => {
        getSound().setMuted(!muted);
        setMuted(!muted);
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />
        <path d={muted ? 'M16 9.5l5 5M21 9.5l-5 5' : 'M15.5 9a4.2 4.2 0 010 6M18 6.5a7.8 7.8 0 010 11'} />
      </svg>
    </button>
  );
}

function Message({ title, body, action }: { title: string; body: string; action?: React.ReactNode }) {
  return (
    <Stage>
      <Board chips={0} lit={false} />
      <div className={styles.topBar}>
        <span />
        <CloseLink />
      </div>
      <section className={styles.scene}>
        <div className={cx(styles.sceneBody, styles.message)}>
          <h1 className={styles.openingTitle}>{title}</h1>
          <p className={styles.lead}>{body}</p>
        </div>
        <footer className={styles.actions}>{action}</footer>
      </section>
    </Stage>
  );
}

function Player2026({ story }: { story: Story }) {
  const reduced = useReducedMotion();
  const [saved, setSaved] = useState<Progress>(readProgress);
  const [progress, setProgress] = useState<Progress>(EMPTY);
  const [placing, setPlacing] = useState(false);
  const [message, setMessage] = useState('');
  const stage = useRef<HTMLDivElement>(null);
  const { viewer, step, guesses } = progress;

  useEffect(() => {
    if (viewer) writeProgress(progress);
  }, [progress, viewer]);

  // 화면을 떠나면 배경음을 끈다
  useEffect(() => () => getSound().stopAmbient(), []);

  // 장면이 바뀌면 키보드·스크린리더 위치를 새 장면 처음으로 옮긴다
  useEffect(() => {
    if (step > 0) stage.current?.focus({ preventScroll: true });
  }, [step]);

  const goTo = useCallback((next: number) => setProgress((value) => ({ ...value, step: next })), []);

  const complete = useCallback(() => {
    getSound().chip();
    vibrate(10);
    if (step === CHAPTERS.length) goTo(FINALE);
    else setPlacing(true);
  }, [step, goTo]);

  useEffect(() => {
    if (!placing) return;
    const timer = window.setTimeout(() => {
      setPlacing(false);
      goTo(step + 1);
    }, reduced ? 700 : 1300);
    return () => window.clearTimeout(timer);
  }, [placing, reduced, step, goTo]);

  const value = useMemo<RecapValue | null>(
    () =>
      viewer && {
        story,
        viewer,
        guesses,
        reduced,
        guess: (patch) => setProgress((current) => ({ ...current, guesses: { ...current.guesses, ...patch } })),
        complete,
        restart: () => {
          setSaved(EMPTY);
          writeProgress(EMPTY);
          setProgress(EMPTY);
        },
        announce: setMessage
      },
    [story, viewer, guesses, reduced, complete]
  );

  const enter = useCallback((next: Viewer) => setProgress({ viewer: next, step: 1, guesses: {} }), []);

  const placed = step === 0 ? 0 : step - 1 + (placing ? 1 : 0);
  const Chapter = CHAPTERS[step - 1];

  return (
    <Stage>
      <Board chips={placed} lit={placing || step === FINALE} complete={step === FINALE} />
      <div className={styles.topBar}>
        <div className={styles.slots} role="img" aria-label={`칩 ${CHAPTERS.length}개 중 ${placed}개`}>
          {RECAP_PLAYERS.map((player, index) => (
            <span key={player} className={cx(styles.slot, index === step - 1 && styles.slotCurrent)}>
              {index < placed && <Chip player={player} size="100%" className={styles.slotChip} />}
            </span>
          ))}
        </div>
        <div className={styles.topActions}>
          <MuteButton />
          <CloseLink />
        </div>
      </div>
      <p className={styles.srOnly} aria-live="polite">
        {message}
      </p>

      <div ref={stage} tabIndex={-1} className={styles.sceneSlot}>
        {step === 0 && (
          <Opening
            remembered={saved.viewer}
            finished={saved.step === FINALE}
            reduced={reduced}
            onEnter={enter}
            onResume={() => setProgress(saved)}
            onForget={() => {
              setSaved(EMPTY);
              writeProgress(EMPTY);
            }}
          />
        )}
        {placing && (
          <p className={styles.placing}>
            {placed === CHAPTERS.length - 1 ? '이제 한 칸' : `${CHAPTERS.length - placed}칸 남았다`}
          </p>
        )}
        {value && !placing && (
          <RecapProvider value={value}>
            {Chapter && <Chapter key={step} />}
            {step === FINALE && <Finale />}
          </RecapProvider>
        )}
      </div>
    </Stage>
  );
}

type Loaded = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; story: Story };

export default function Recap2026() {
  const preview = useSearchParams().get('preview') === '1';
  const open = preview || Date.now() >= RELEASE_AT;
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const load = async () => {
      setLoaded({ status: 'loading' });
      try {
        const response = await fetch(`/api/sequence/recap/${YEAR}/story`, { signal: controller.signal });
        const body = await response.json();
        if (!response.ok) throw new Error(body.error);
        setLoaded({ status: 'ready', story: body.data });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('2026 Recap 불러오기 오류:', error);
        setLoaded({ status: 'error', message: '잠시 뒤에 다시 시도해 주세요' });
      }
    };
    void load();
    return () => controller.abort();
  }, [open, attempt]);

  if (!open) {
    return <Message title="집계 중" body="마지막 판까지 세고 있어요. 1월 1일 0시에 열려요." />;
  }
  if (loaded.status === 'loading') return <Message title="카드 섞는 중" body="잠깐만 기다려 주세요" />;
  if (loaded.status === 'error') {
    return (
      <Message
        title="불러오지 못했어요"
        body={loaded.message}
        action={<Button onClick={() => setAttempt(attempt + 1)}>다시 시도</Button>}
      />
    );
  }
  return <Player2026 story={loaded.story} />;
}
