'use client';

import { useAuth } from '@/components/AuthProvider';
import { getPlayerDisplayName } from '@/utils/playerNames';

export default function HomeLoginBar() {
  const { auth, me, openLogin, logout } = useAuth();

  return (
    <div className="flex items-center justify-between bg-surface rounded-lg border border-border px-4 py-3 mb-4 text-sm">
      {me ? (
        <>
          <span className="text-foreground">
            <span className="font-semibold">{getPlayerDisplayName(me)}</span>
            <span className="text-muted">(으)로 접속 중</span>
          </span>
          <button type="button" onClick={logout} className="text-muted hover:text-accent">
            로그아웃
          </button>
        </>
      ) : (
        <>
          <span className="text-muted">{auth ? '기록을 남기려면 로그인하세요.' : '확인 중...'}</span>
          {auth && (
            <button
              type="button"
              onClick={openLogin}
              className="px-3 py-1.5 rounded-md bg-accent-gradient text-white font-semibold"
            >
              로그인
            </button>
          )}
        </>
      )}
    </div>
  );
}
