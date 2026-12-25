import { Player } from '@/utils/recap2026/types';

export const FELT = '#0F3D2E';
export const GOLD = '#E8B64A';

export const CHIPS: Record<Player, { color: string; initial: string }> = {
  잡: { color: '#E5484D', initial: '채' },
  큐: { color: '#3E8BFF', initial: '순' },
  지: { color: '#2FBF71', initial: '진' },
  머: { color: '#F5A524', initial: '희' },
  웅: { color: '#A970FF', initial: '재' }
};
