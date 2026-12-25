'use client';

import { useCallback, useEffect, useState } from 'react';
import type { AuthStatus, PlayerCode } from '@/components/LoginModal';

export type Album = {
  _id: string;
  title: string;
  date: string;
  description: string;
  createdBy: PlayerCode;
  photoCount: number;
  createdAt: string;
  coverUrl: string | null;
};

export type Photo = {
  _id: string;
  uploader: PlayerCode;
  width: number;
  height: number;
  takenAt: string | null;
  createdAt: string;
  thumbUrl: string;
  displayUrl: string;
  downloadUrl: string;
};

export async function api<T = any>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data?: T; error?: string; body: any }> {
  const response = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) }
  });
  const body = await response.json().catch(() => ({}));
  return { ok: response.ok && body.success, status: response.status, data: body.data, error: body.error, body };
}

export const getKstToday = () => new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);

export const formatAlbumDate = (date: string) => date.replaceAll('-', '.');

export const formatDateTime = (value: string) => {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** 사이트 공통 PIN 세션 상태 */
export function useMemberAuth() {
  const [auth, setAuth] = useState<AuthStatus | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);

  const refresh = useCallback(async () => {
    const result = await api<AuthStatus>('/api/insung/auth/status');
    if (result.ok && result.data) setAuth(result.data);
    return result.data ?? null;
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const logout = async () => {
    await api('/api/insung/auth/logout', { method: 'POST' });
    await refresh();
  };

  return { auth, me: auth?.me ?? null, refresh, logout, loginOpen, setLoginOpen };
}
