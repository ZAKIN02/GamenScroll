/**
 * GameModule Interface
 *
 * Standard interface for all games in GamenScroll
 * Enables consistent behavior across native and external games
 */

import { ComponentType } from 'react';

/**
 * Game control scheme
 */
export type GameControls = 'tap' | 'swipe' | 'drag' | 'tilt' | 'mixed';

/**
 * Game category for filtering/grouping
 */
export type GameCategory = 'arcade' | 'puzzle' | 'reflex' | 'board' | 'strategy' | '3d';

/**
 * Game difficulty level
 */
export type GameDifficulty = 'easy' | 'medium' | 'hard' | 'endless';

/**
 * Props that every game component must accept
 */
export interface GameComponentProps {
  /** Called when game ends with final score */
  onGameOver: (score: number) => void;
  /** Called on score updates during gameplay */
  onScoreUpdate?: (score: number) => void;
  /** Called when game is ready to start */
  onReady?: () => void;
  /** Whether sound effects are muted */
  muted?: boolean;
  /** Whether to reduce motion/animations */
  reducedMotion?: boolean;
  /** Game is paused externally (e.g., app backgrounded) */
  paused?: boolean;
}

/**
 * Ref methods exposed by game components
 */
export interface GameRef {
  /** Pause the game */
  pause: () => void;
  /** Resume the game */
  resume: () => void;
  /** Restart the game */
  restart: () => void;
  /** Get current score */
  getScore: () => number;
}

/**
 * Complete game module definition
 */
export interface GameModule {
  /** Unique identifier */
  id: string;
  /** Display name shown in UI */
  name: string;
  /** Short description */
  description: string;
  /** Game category */
  category: GameCategory;
  /** Control scheme */
  controls: GameControls;
  /** Expected difficulty */
  difficulty: GameDifficulty;
  /** The React component */
  component: ComponentType<GameComponentProps>;
  /** Primary color for theming (hex) */
  themeColor: string;
  /** Icon name from icon library */
  icon?: string;
  /** Whether game is enabled */
  enabled: boolean;
  /** Minimum SDK version required */
  minSdkVersion?: number;
  /** Whether game uses 3D graphics */
  uses3D?: boolean;
  /** Required permissions */
  permissions?: ('accelerometer' | 'gyroscope' | 'camera')[];
  /** Original source attribution */
  attribution?: {
    author: string;
    repo?: string;
    license: string;
  };
}

/**
 * Game state for external management
 */
export interface GameState {
  isPlaying: boolean;
  isPaused: boolean;
  score: number;
  highScore: number;
  gamesPlayed: number;
}

/**
 * Game event types for analytics
 */
export type GameEventType =
  | 'game_start'
  | 'game_end'
  | 'game_pause'
  | 'game_resume'
  | 'score_update'
  | 'achievement_unlocked';

export interface GameEvent {
  type: GameEventType;
  gameId: string;
  timestamp: number;
  data?: Record<string, unknown>;
}

/**
 * Default game props for convenience
 */
export const DEFAULT_GAME_PROPS: Partial<GameComponentProps> = {
  muted: false,
  reducedMotion: false,
  paused: false,
};
