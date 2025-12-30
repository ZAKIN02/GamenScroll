/**
 * Game Registry
 *
 * Contains all available games with their metadata and configurations.
 * Games are loaded as web bundles from the assets folder.
 */

export type GameCategory = 'puzzle' | 'reflex' | 'memory' | 'aim' | 'arcade';

export interface GameConfig {
  id: string;
  displayName: string;
  description: string;
  category: GameCategory;
  controls: string;
  /** Duration in seconds, 0 = unlimited */
  durationSeconds: number;
  /** Path to game bundle in assets */
  bundlePath: string;
  /** Original repository for attribution */
  originalRepo: string;
  /** Whether game is ready to use */
  enabled: boolean;
  /** Minimum score to be considered "completed" */
  minScore?: number;
  /** Color theme override */
  themeColor?: string;
}

// MVP Game Pack - 12 games
export const GAME_REGISTRY: GameConfig[] = [
  // Classic Arcade
  {
    id: 'pacman',
    displayName: 'Pac-Man',
    description: 'Eat dots, avoid ghosts, grab power pellets!',
    category: 'arcade',
    controls: 'Swipe / Buttons',
    durationSeconds: 0,
    bundlePath: 'games/pacman',
    originalRepo: 'daleharvey/pacman',
    enabled: true,
    minScore: 1000,
    themeColor: '#FFFF00',
  },
  {
    id: 'slither',
    displayName: 'Slither',
    description: 'Eat orbs to grow. Avoid hitting other snakes!',
    category: 'arcade',
    controls: 'Joystick + Boost',
    durationSeconds: 0,
    bundlePath: 'games/slither',
    originalRepo: 'knagaitsev/slither.io-clone',
    enabled: true,
    minScore: 500,
    themeColor: '#4ade80',
  },

  // Puzzle Games
  {
    id: 'tile-merge',
    displayName: 'Tile Merge',
    description: 'Swipe to merge tiles and reach 2048!',
    category: 'puzzle',
    controls: 'Swipe',
    durationSeconds: 0,
    bundlePath: 'games/tile-merge',
    originalRepo: 'gabrielecirulli/2048',
    enabled: true,
    minScore: 2048,
  },
  {
    id: 'klotski',
    displayName: 'Klotski',
    description: 'Slide blocks to free the red piece.',
    category: 'puzzle',
    controls: 'Drag',
    durationSeconds: 0,
    bundlePath: 'games/klotski',
    originalRepo: 'CoderLim/klotski-game',
    enabled: true,
  },
  {
    id: 'tic-tac-toe',
    displayName: 'Tic Tac Toe',
    description: 'Classic X and O game against AI.',
    category: 'puzzle',
    controls: 'Tap',
    durationSeconds: 0,
    bundlePath: 'games/tic-tac-toe',
    originalRepo: 'Torvec/tic-tac-toe-classic',
    enabled: true,
    minScore: 1,
  },

  // Memory Games
  {
    id: 'chimp-test',
    displayName: 'Chimp Test',
    description: 'Remember and tap numbers in order.',
    category: 'memory',
    controls: 'Tap',
    durationSeconds: 0,
    bundlePath: 'games/chimp-test',
    originalRepo: 'gopoyrol/ChimpMemoryTest',
    enabled: true,
    minScore: 7,
  },

  // Arcade Games
  {
    id: 'snake',
    displayName: 'Snake',
    description: 'Eat food and grow longer. Don\'t crash!',
    category: 'arcade',
    controls: 'Swipe / Buttons',
    durationSeconds: 0,
    bundlePath: 'games/snake',
    originalRepo: 'Nischayb99/Snake-Game',
    enabled: true,
    minScore: 50,
  },
  {
    id: 'classic-pong',
    displayName: 'Classic Pong',
    description: 'First to 11 points wins!',
    category: 'arcade',
    controls: 'Buttons',
    durationSeconds: 0,
    bundlePath: 'games/classic-pong',
    originalRepo: 'TheGhostPacket/classic-pong-game',
    enabled: true,
    minScore: 11,
  },
  {
    id: 'mondri-pong',
    displayName: 'Mondri Pong',
    description: 'Mondrian-styled Pong. First to 7!',
    category: 'arcade',
    controls: 'Buttons',
    durationSeconds: 0,
    bundlePath: 'games/mondri-pong',
    originalRepo: 'kmhcreative/MondriPong',
    enabled: true,
    minScore: 7,
  },
  {
    id: 'brick-break',
    displayName: 'Brick Break',
    description: 'Bounce the ball to break all bricks.',
    category: 'arcade',
    controls: 'Drag',
    durationSeconds: 0,
    bundlePath: 'games/brick-break',
    originalRepo: 'ChanMeng666/html-brick-game',
    enabled: true,
  },
  {
    id: 'pumpkin-catch',
    displayName: 'Pumpkin Catch',
    description: 'Tap falling pumpkins before they land!',
    category: 'arcade',
    controls: 'Tap',
    durationSeconds: 0,
    bundlePath: 'games/pumpkin-catch',
    originalRepo: 'bytemunch/pumpkin-game',
    enabled: true,
    minScore: 100,
  },
  {
    id: 'sky-shooter',
    displayName: 'Sky Shooter',
    description: 'Shoot enemy planes and survive!',
    category: 'arcade',
    controls: 'Buttons',
    durationSeconds: 0,
    bundlePath: 'games/sky-shooter',
    originalRepo: 'c301/planes-phaser-game',
    enabled: true,
    minScore: 100,
  },
];

// Extra games for later batch
export const EXTRA_GAMES: GameConfig[] = [
  {
    id: 'castle-fire',
    displayName: 'Castle Fire',
    description: 'Defend your castle from the fire!',
    category: 'arcade',
    controls: 'Tap',
    durationSeconds: 0,
    bundlePath: 'games/castle-fire',
    originalRepo: 'js13kGames/castlefire',
    enabled: false,
  },
  {
    id: 'line-factory',
    displayName: 'Line Factory',
    description: 'Connect the dots in the factory.',
    category: 'puzzle',
    controls: 'Drag',
    durationSeconds: 0,
    bundlePath: 'games/line-factory',
    originalRepo: 'jaller94/line-factory',
    enabled: false,
  },
];

// Get enabled games only
export function getEnabledGames(): GameConfig[] {
  return GAME_REGISTRY.filter(game => game.enabled);
}

// Get game by ID
export function getGameById(id: string): GameConfig | undefined {
  return GAME_REGISTRY.find(game => game.id === id);
}

// Get games by category
export function getGamesByCategory(category: GameCategory): GameConfig[] {
  return GAME_REGISTRY.filter(game => game.category === category && game.enabled);
}

// Category display names
export const CATEGORY_NAMES: Record<GameCategory, string> = {
  puzzle: 'Puzzle',
  reflex: 'Reflex',
  memory: 'Memory',
  aim: 'Aim',
  arcade: 'Arcade',
};

// Category colors (matches theme)
export const CATEGORY_COLORS: Record<GameCategory, string> = {
  puzzle: '#8B5CF6', // Violet
  reflex: '#F97316', // Orange
  memory: '#06B6D4', // Cyan
  aim: '#EC4899',    // Pink
  arcade: '#10B981', // Emerald
};
