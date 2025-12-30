/**
 * Native Games Index
 *
 * Export all native React Native games
 * These use react-native-game-engine, not WebView
 */

export { default as FlappyGame } from './FlappyGame';
export { default as SnakeGame } from './SnakeGame';
export { default as TetrisGame } from './TetrisGame';
export { default as Match3Game } from './Match3Game';
export { default as PongGame } from './PongGame';
export { default as AgarGame } from './AgarGame';
export { default as NeonSlitherGame } from './NeonSlitherGame';
export { default as ChessGame } from './ChessGame';
export { default as TicTacToeGame } from './TicTacToeGame';
export { default as MemoryGame } from './MemoryGame';
export { default as Game2048 } from './Game2048';
export { default as ColorSwitchGame } from './ColorSwitchGame';
export { default as StackGame } from './StackGame';
export { default as DoodleJumpGame } from './DoodleJumpGame';
export { default as BrickBreakerGame } from './BrickBreakerGame';
export { default as CrossyRoadGame } from './CrossyRoadGame';
export { default as StickHeroGame } from './StickHeroGame';

// Game metadata for native games
export interface NativeGameInfo {
  id: string;
  name: string;
  description: string;
  component: React.ComponentType<{
    onGameOver?: (score: number) => void;
    onScoreUpdate?: (score: number) => void;
  }>;
  controls: 'tap' | 'swipe';
  category: 'arcade' | 'puzzle' | 'reflex' | 'board';
}

import FlappyGame from './FlappyGame';
import SnakeGame from './SnakeGame';
import TetrisGame from './TetrisGame';
import Match3Game from './Match3Game';
import PongGame from './PongGame';
import AgarGame from './AgarGame';
import NeonSlitherGame from './NeonSlitherGame';
import ChessGame from './ChessGame';
import TicTacToeGame from './TicTacToeGame';
import MemoryGame from './MemoryGame';
import Game2048 from './Game2048';
import ColorSwitchGame from './ColorSwitchGame';
import StackGame from './StackGame';
import DoodleJumpGame from './DoodleJumpGame';
import BrickBreakerGame from './BrickBreakerGame';
import CrossyRoadGame from './CrossyRoadGame';
import StickHeroGame from './StickHeroGame';

export const NATIVE_GAMES: NativeGameInfo[] = [
  // ARCADE - Fast action games
  {
    id: 'flappy-native',
    name: 'Flappy',
    description: 'Tap to fly through the pipes!',
    component: FlappyGame,
    controls: 'tap',
    category: 'reflex',
  },
  {
    id: 'snake-native',
    name: 'Snake',
    description: 'Swipe to move and eat food!',
    component: SnakeGame,
    controls: 'swipe',
    category: 'arcade',
  },
  {
    id: 'tetris-native',
    name: 'Falling Blocks',
    description: 'Stack blocks and clear lines!',
    component: TetrisGame,
    controls: 'swipe',
    category: 'arcade',
  },
  {
    id: 'pong-native',
    name: 'Pong',
    description: 'Drag paddle to beat the AI!',
    component: PongGame,
    controls: 'swipe',
    category: 'reflex',
  },
  {
    id: 'agar-native',
    name: 'Cell Eater',
    description: 'Eat smaller cells to grow!',
    component: AgarGame,
    controls: 'tap',
    category: 'arcade',
  },
  {
    id: 'neon-slither-native',
    name: 'Neon Slither',
    description: 'Guide your glowing snake!',
    component: NeonSlitherGame,
    controls: 'tap',
    category: 'arcade',
  },
  // PUZZLE - Thinking games
  {
    id: '2048-native',
    name: '2048',
    description: 'Swipe to merge tiles!',
    component: Game2048,
    controls: 'swipe',
    category: 'puzzle',
  },
  {
    id: 'match3-native',
    name: 'Match 3',
    description: 'Swap gems to match 3!',
    component: Match3Game,
    controls: 'tap',
    category: 'puzzle',
  },
  {
    id: 'crossyroad-native',
    name: 'Crossy Hop',
    description: 'Hop through traffic and rivers!',
    component: CrossyRoadGame,
    controls: 'swipe',
    category: 'arcade',
  },
  {
    id: 'stickhero-native',
    name: 'Stick Hero',
    description: 'Build bridges, time it right!',
    component: StickHeroGame,
    controls: 'tap',
    category: 'reflex',
  },
  {
    id: 'memory-native',
    name: 'Memory',
    description: 'Find matching pairs!',
    component: MemoryGame,
    controls: 'tap',
    category: 'puzzle',
  },
  // REFLEX - Timing games
  {
    id: 'colorswitch-native',
    name: 'Color Switch',
    description: 'Jump through matching colors!',
    component: ColorSwitchGame,
    controls: 'tap',
    category: 'reflex',
  },
  {
    id: 'stack-native',
    name: 'Stack',
    description: 'Tap to stack perfectly!',
    component: StackGame,
    controls: 'tap',
    category: 'reflex',
  },
  // BOARD - Strategy games
  {
    id: 'chess-native',
    name: 'Chess',
    description: 'Classic strategy game',
    component: ChessGame,
    controls: 'tap',
    category: 'board',
  },
  {
    id: 'tictactoe-native',
    name: 'Tic Tac Toe',
    description: 'X vs O strategy!',
    component: TicTacToeGame,
    controls: 'tap',
    category: 'board',
  },
  // NEW - Popular mobile games
  {
    id: 'doodlejump-native',
    name: 'Sky Jump',
    description: 'Jump as high as you can!',
    component: DoodleJumpGame,
    controls: 'swipe',
    category: 'arcade',
  },
  {
    id: 'brickbreaker-native',
    name: 'Brick Breaker',
    description: 'Break all the bricks!',
    component: BrickBreakerGame,
    controls: 'swipe',
    category: 'arcade',
  },
];

// Get native game by ID
export function getNativeGame(id: string): NativeGameInfo | undefined {
  return NATIVE_GAMES.find((game) => game.id === id);
}

// Check if a game ID is a native game
export function isNativeGame(id: string): boolean {
  return NATIVE_GAMES.some((game) => game.id === id);
}
