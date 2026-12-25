import { Player } from '@/utils/recap2026/types';

export const FELT = '#0F3D2E';
export const GOLD = '#E8B64A';

// 칩에는 한 글자 호칭(잡·큐·지·머·웅)을 쓴다. 이름과의 대응은 루트 PLAYERS.md 참고
export const CHIPS: Record<Player, { color: string; initial: string }> = {
  잡: { color: '#E5484D', initial: '잡' },
  큐: { color: '#3E8BFF', initial: '큐' },
  지: { color: '#2FBF71', initial: '지' },
  머: { color: '#F5A524', initial: '머' },
  웅: { color: '#A970FF', initial: '웅' }
};
