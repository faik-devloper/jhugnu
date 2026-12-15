export type ScreenMode = 'welcome' | 'characters' | 'play';

export type GameState = 'ambient' | 'start' | 'play' | 'paused' | 'over';

export type DifficultyMode = 'easy' | 'normal' | 'hard';

export interface Character {
  id: string;
  name: string;
  photoUrl: string;
  createdAt: number;
  isDefault?: boolean;
}

export interface GameSnapshot {
  state: GameState;
  score: number;
  best: number;
  isNewBest: boolean;
  difficulty: DifficultyMode;
  difficultyLevel: number;
}
