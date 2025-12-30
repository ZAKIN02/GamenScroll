// Games Module - Export all game-related utilities

// SDK
export { GAME_SDK_SCRIPT, wrapGameWithSDK } from './sdk/GameSDK';
export type { GameMessage, ScorePayload, GameOverPayload } from './sdk/GameSDK';

// Registry
export {
  GAME_REGISTRY,
  EXTRA_GAMES,
  getEnabledGames,
  getGameById,
  getGamesByCategory,
  CATEGORY_NAMES,
  CATEGORY_COLORS,
} from './registry';
export type { GameConfig, GameCategory } from './registry';

// Components
export { WebGameContainer } from './WebGameContainer';
export type { WebGameContainerProps, WebGameContainerRef } from './WebGameContainer';

// Loader
export { loadGameHtml, preloadGames, clearGameCache } from './GameLoader';

// Local Games (offline support)
export { hasLocalGame, loadLocalGame, getLocalGameSlugs } from './localGames';

// Game Adapters (SDK integration for vanilla games)
export { getGameAdapter, GAME_ADAPTERS } from './adapters';
