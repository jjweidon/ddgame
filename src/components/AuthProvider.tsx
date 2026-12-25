'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import LoginModal, { AuthStatus, PlayerCode } from '@/components/LoginModal';

type AuthContextValue = {
  auth: AuthStatus | null; // null이면 아직 확인 중
  me: PlayerCode | null;
  openLogin: () => void;
  logout: () => Promise<void>;
  /** 로그인이 필요하다는 401을 받으면 로그인 모달을 띄우고, 로그인에 성공하면 같은 요청을 한 번 더 보낸다 */
  fetchWithLogin: (url: string, init?: RequestInit) => Promise<Response>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth는 AuthProvider 안에서만 쓸 수 있습니다.');
  return value;
}

// 모든 서비스가 함께 쓰는 로그인 상태와 로그인 모달 (루트 레이아웃에서 한 번만 감싼다)
export default function AuthProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const waiters = useRef<Array<(loggedIn: boolean) => void>>([]);

  const refresh = useCallback(async (): Promise<AuthStatus | null> => {
    try {
      const response = await fetch('/api/auth/status');
      const body = await response.json();
      if (!response.ok || !body.success) return null;
      setAuth(body.data);
      return body.data;
    } catch {
      return null;
    }
  }, []);

  const openLogin = useCallback(() => setLoginOpen(true), []);

  const closeLogin = useCallback((loggedIn: boolean) => {
    setLoginOpen(false);
    waiters.current.splice(0).forEach((resolve) => resolve(loggedIn));
  }, []);

  // 페이지를 옮기면 모달을 닫고 세션이 아직 유효한지 다시 확인
  useEffect(() => {
    closeLogin(false);
    refresh();
  }, [pathname, closeLogin, refresh]);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    await refresh();
  }, [refresh]);

  const fetchWithLogin = useCallback(
    async (url: string, init?: RequestInit) => {
      const response = await fetch(url, init);
      if (response.status !== 401) return response;
      const body = await response.clone().json().catch(() => null);
      if (!body?.requiresLogin) return response;

      const status = await refresh();
      if (!status) return response;
      const loggedIn =
        status.me !== null ||
        (await new Promise<boolean>((resolve) => {
          waiters.current.push(resolve);
          setLoginOpen(true);
        }));
      return loggedIn ? fetch(url, init) : response;
    },
    [refresh]
  );

  const value = useMemo(
    () => ({ auth, me: auth?.me ?? null, openLogin, logout, fetchWithLogin }),
    [auth, openLogin, logout, fetchWithLogin]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
      {loginOpen && auth && (
        <LoginModal
          players={auth.players}
          onClose={() => closeLogin(false)}
          onLoggedIn={async () => {
            await refresh();
            closeLogin(true);
          }}
          onReset={refresh}
        />
      )}
    </AuthContext.Provider>
  );
}
