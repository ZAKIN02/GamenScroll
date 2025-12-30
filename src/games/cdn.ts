/**
 * CDN Configuration for Game Loading
 *
 * Games are hosted on Cloudflare R2 for fast global delivery.
 * Structure: {CDN_BASE_URL}/bundles/{slug}/{sha}/index.html
 */

// Cloudflare R2 public URL
export const CDN_BASE_URL = 'https://pub-057249febbef467baaf634c447e3ca06.r2.dev';

// Whether to prefer CDN over local assets
export const USE_CDN = true;

// Fallback to local if CDN fails
export const FALLBACK_TO_LOCAL = true;

// Cache TTL for CDN games (in ms)
export const CDN_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

/**
 * Game bundle SHA mappings
 * Maps game slug to its commit SHA for URL construction
 */
// Game info for CDN games
export interface CDNGameInfo {
  sha: string;
  name: string;
  description: string;
  controls: string;
  orientation: 'portrait' | 'landscape';
}

export const CDN_GAME_INFO: Record<string, CDNGameInfo> = {
  // PlayPager games (no ads, mobile responsive, proven to work)
  'chess': {
    sha: 'external',
    name: 'Chess',
    description: 'Classic chess against AI',
    controls: 'tap',
    orientation: 'portrait',
  },
  'checkers': {
    sha: 'external',
    name: 'Checkers',
    description: 'Classic checkers game',
    controls: 'tap',
    orientation: 'portrait',
  },
  'solitaire': {
    sha: 'external',
    name: 'Solitaire',
    description: 'Classic card game',
    controls: 'tap',
    orientation: 'portrait',
  },
  'sudoku': {
    sha: 'external',
    name: 'Sudoku',
    description: 'Number puzzle game',
    controls: 'tap',
    orientation: 'portrait',
  },
  'falling-cubes': {
    sha: 'external',
    name: 'Falling Cubes',
    description: 'Match colors as cubes fall',
    controls: 'tap',
    orientation: 'portrait',
  },
  'word-puzzle': {
    sha: 'external',
    name: 'Word Puzzle',
    description: 'Find hidden words',
    controls: 'swipe',
    orientation: 'portrait',
  },
  'reversi': {
    sha: 'external',
    name: 'Reversi',
    description: 'Classic Othello board game',
    controls: 'tap',
    orientation: 'portrait',
  },
  // Other external games
  '2048-live': {
    sha: 'external',
    name: '2048',
    description: 'Swipe to merge tiles!',
    controls: 'swipe',
    orientation: 'portrait',
  },
  'hextris-live': {
    sha: 'external',
    name: 'Hextris',
    description: 'Match colors on the hexagon!',
    controls: 'tap',
    orientation: 'portrait',
  },
  // CDN games
  'pacman': {
    sha: '3acc5e2bb10e93c8f08eceb1562e1a16d672a1c6',
    name: 'Pac-Man',
    description: 'Navigate the maze and eat all the dots while avoiding ghosts.',
    controls: 'dpad',
    orientation: 'portrait',
  },
  'slither': {
    sha: '48c3df820b5b5012e4827f95dfe2becf1d6498fa',
    name: 'Slither',
    description: 'Grow your snake by eating orbs and avoid other players.',
    controls: 'joystick',
    orientation: 'portrait',
  },
  'agar': {
    sha: '8b4657210544917843538fead613a6a0e241b24c',
    name: 'Cell Eater',
    description: 'Absorb smaller cells to grow and dominate the arena.',
    controls: 'joystick',
    orientation: 'portrait',
  },
  'tile-merge': {
    sha: '478b6ec346e3787f589e4af751378d06ded4cbbc',
    name: 'Tile Merge',
    description: 'Swipe to merge tiles and reach the highest value.',
    controls: 'swipe',
    orientation: 'portrait',
  },
  'hextris': {
    sha: '3f4847dc8fd7dab3d1c87e6324b9159d92fbd396',
    name: 'Hextris',
    description: 'Rotate the hexagon to match falling blocks by color.',
    controls: 'tap',
    orientation: 'portrait',
  },
  'flappy': {
    sha: '0f7c8523ce88ed206c5cd766c6814dad244082a3',
    name: 'Flappy',
    description: 'Tap to fly and navigate through the pipes.',
    controls: 'tap',
    orientation: 'portrait',
  },
  'dino-run': {
    sha: '5455bfa408ec6b707c7300ff194b7390733a766d',
    name: 'Dino Run',
    description: 'Jump over obstacles and run as far as you can.',
    controls: 'tap',
    orientation: 'landscape',
  },
  'minesweeper': {
    sha: 'f48ed995ec0598e7283864556f5a8cf2a55783bf',
    name: 'Minesweeper',
    description: 'Clear the minefield without detonating any mines.',
    controls: 'tap',
    orientation: 'portrait',
  },
  'brick-break': {
    sha: '62fff4fc5dc4423c163a7cecc2cf5ee08518e199',
    name: 'Brick Break',
    description: 'Break bricks and keep the ball in play.',
    controls: 'touch',
    orientation: 'portrait',
  },
  'falling-blocks': {
    sha: '16bbc9baa66a143f64ec47fcf71b74cc71b8338b',
    name: 'Falling Blocks',
    description: 'Rotate and place blocks to clear lines.',
    controls: 'swipe',
    orientation: 'portrait',
  },
};

// Legacy: simple SHA mapping for backwards compat
export const CDN_GAME_SHAS: Record<string, string> = Object.fromEntries(
  Object.entries(CDN_GAME_INFO).map(([slug, info]) => [slug, info.sha])
);

/**
 * External game URLs - mobile-optimized games
 * PlayPager: No ads, mobile responsive, clean embeds
 */
export const EXTERNAL_GAME_URLS: Record<string, string> = {
  // PlayPager games (proven mobile-responsive, no ads)
  'chess': 'https://playpager.com/embed/chess/index.html',
  'checkers': 'https://playpager.com/embed/checkers/index.html',
  'solitaire': 'https://playpager.com/embed/solitaire/index.html',
  'sudoku': 'https://playpager.com/embed/sudoku/index.html',
  'falling-cubes': 'https://playpager.com/embed/cubes/index.html',
  'word-puzzle': 'https://playpager.com/embed/wordpuzzle/index.html',
  'reversi': 'https://playpager.com/embed/reversi/index.html',
  // Other external
  '2048-live': 'https://play2048.co/',
  'hextris-live': 'https://hextris.io/',
};

/**
 * Games sorted by quality - PlayPager first (guaranteed mobile support)
 */
export const CDN_GAMES_PRIORITY: string[] = [
  // PlayPager games - guaranteed to work on mobile
  'chess',
  'solitaire',
  'sudoku',
  'checkers',
  'falling-cubes',
  'word-puzzle',
  'reversi',
  // Other external
  '2048-live',
  'hextris-live',
];

/**
 * Get URL for a game (external or CDN)
 */
export function getCdnGameUrl(gameId: string): string {
  // Check external URLs first
  if (EXTERNAL_GAME_URLS[gameId]) {
    return EXTERNAL_GAME_URLS[gameId];
  }

  const sha = CDN_GAME_SHAS[gameId];
  if (!sha) {
    // Fallback to old pattern for games not in the SHA mapping
    return `${CDN_BASE_URL}/games/${gameId}/index.html`;
  }
  return `${CDN_BASE_URL}/bundles/${gameId}/${sha}/index.html`;
}

/**
 * List of games available on CDN (uses priority order)
 */
export const CDN_GAMES: string[] = CDN_GAMES_PRIORITY;

/**
 * Check if a game is available (CDN or external)
 */
export function isGameOnCdn(gameId: string): boolean {
  return CDN_GAMES_PRIORITY.includes(gameId) || gameId in EXTERNAL_GAME_URLS;
}
