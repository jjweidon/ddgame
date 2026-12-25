import { createContext, useContext } from 'react';
import { Player, Story } from '@/utils/recap2026/types';

export type Viewer = Player;

export interface RecapValue {
  story: Story;
  viewer: Viewer;
  reduced: boolean;
  /** 챕터를 마치고(또는 건너뛰고) 다음 칩을 놓는다 */
  complete: () => void;
  restart: () => void;
  /** 스크린리더용 안내 */
  announce: (message: string) => void;
}

const RecapContext = createContext<RecapValue | null>(null);
export const RecapProvider = RecapContext.Provider;

export function useRecap(): RecapValue {
  const value = useContext(RecapContext);
  if (!value) throw new Error('RecapProvider 안에서만 쓸 수 있습니다.');
  return value;
}
