import type { PlayerCode } from '@/components/LoginModal';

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
