// Local game bundles for offline support and faster loading
// These are bundled directly in the app

import { Asset } from 'expo-asset';
import { File } from 'expo-file-system/next';

// Map of game slugs to their local HTML assets
// Only verified working games with fully inlined JS/CSS
const LOCAL_GAME_ASSETS: Record<string, number> = {
  // Verified working games
  'tile-merge': require('../../assets/games/tile-merge/index.html'),
  'line-runner': require('../../assets/games/line-runner/index.html'),
  'brick-break': require('../../assets/games/brick-break/index.html'),
  'bounce-arena': require('../../assets/games/bounce-arena/public/index.html'),
  // TODO: These need more work to fully bundle external assets/fonts
  // 'falling-blocks': require('../../assets/games/falling-blocks/index.html'), // needs Tailwind
  // 'hextris': require('../../assets/games/hextris/index.html'), // needs fonts
  // 'floppy-bird': require('../../assets/games/floppy-bird/index.html'), // needs testing
  // 'dino-run': require('../../assets/games/dino-run/index.html'), // needs sprite images
};

// Cache for loaded HTML content
const htmlCache: Record<string, string> = {};

/**
 * Check if a game is available locally
 */
export function hasLocalGame(gameSlug: string): boolean {
  return gameSlug in LOCAL_GAME_ASSETS;
}

/**
 * Load a game's HTML content from local assets
 */
export async function loadLocalGame(gameSlug: string): Promise<string | null> {
  // Check cache first
  if (htmlCache[gameSlug]) {
    return htmlCache[gameSlug];
  }

  const assetModule = LOCAL_GAME_ASSETS[gameSlug];
  if (!assetModule) {
    return null;
  }

  try {
    // Load the asset
    const asset = Asset.fromModule(assetModule);
    await asset.downloadAsync();

    if (!asset.localUri) {
      console.warn(`No localUri for game ${gameSlug}`);
      return null;
    }

    // Read the HTML content using new File API
    const file = new File(asset.localUri);
    const html = await file.text();

    // Cache it
    htmlCache[gameSlug] = html;

    return html;
  } catch (error) {
    console.error(`Failed to load local game ${gameSlug}:`, error);
    return null;
  }
}

/**
 * Get the base URL for a local game's assets
 * This is used to resolve relative paths in the HTML
 */
export function getLocalGameBaseUrl(gameSlug: string): string {
  // For local games, we don't have a proper base URL since assets are bundled
  // The games need to be self-contained or use absolute URLs
  return '';
}

/**
 * List all available local games
 */
export function getLocalGameSlugs(): string[] {
  return Object.keys(LOCAL_GAME_ASSETS);
}
