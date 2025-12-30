/**
 * Game Loader
 *
 * Loads game HTML from CDN (Cloudflare R2) or bundled assets.
 * CDN structure: {CDN_BASE_URL}/games/{gameId}/index.html
 * Local fallback: /assets/games/{gameId}/index.html
 */

import { Asset } from 'expo-asset';
import * as FileSystem from 'expo-file-system/legacy';
import { GameConfig, getEnabledGames, getGameById } from './registry';
import { CDN_BASE_URL, USE_CDN, FALLBACK_TO_LOCAL, CDN_GAMES, getCdnGameUrl, isGameOnCdn } from './cdn';

// Cache for loaded game HTML
const gameCache = new Map<string, string>();

// Map game IDs to their bundled HTML assets (fallback)
// We use require() to bundle these with the app
const gameAssets: Record<string, number> = {
  'tile-merge': require('../../assets/games/tile-merge/index.html'),
  'brick-break': require('../../assets/games/brick-break/index.html'),
  'line-runner': require('../../assets/games/line-runner/index.html'),
  'bounce-arena': require('../../assets/games/bounce-arena/public/index.html'),
};

/**
 * Load game HTML from CDN
 */
async function loadFromCdn(gameId: string): Promise<string | null> {
  const url = getCdnGameUrl(gameId);
  console.log(`[GameLoader] Loading from CDN: ${url}`);

  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'text/html',
      },
    });

    if (!response.ok) {
      console.warn(`[GameLoader] CDN returned ${response.status} for ${gameId}`);
      return null;
    }

    const html = await response.text();
    console.log(`[GameLoader] Loaded ${gameId} from CDN (${html.length} bytes)`);
    return html;
  } catch (error) {
    console.warn(`[GameLoader] CDN fetch failed for ${gameId}:`, error);
    return null;
  }
}

/**
 * Load game HTML from local bundled assets
 */
async function loadFromLocal(gameId: string): Promise<string | null> {
  const assetModule = gameAssets[gameId];
  if (!assetModule) {
    console.warn(`[GameLoader] No local asset for: ${gameId}`);
    return null;
  }

  try {
    const asset = Asset.fromModule(assetModule);
    await asset.downloadAsync();

    if (!asset.localUri) {
      console.warn(`[GameLoader] Asset has no localUri: ${gameId}`);
      return null;
    }

    const html = await FileSystem.readAsStringAsync(asset.localUri);
    console.log(`[GameLoader] Loaded ${gameId} from local (${html.length} bytes)`);
    return html;
  } catch (error) {
    console.error(`[GameLoader] Local load failed for ${gameId}:`, error);
    return null;
  }
}

/**
 * Load game HTML content - tries CDN first, then local fallback
 */
export async function loadGameHtml(gameId: string): Promise<string | null> {
  // Check cache first
  if (gameCache.has(gameId)) {
    console.log(`[GameLoader] Cache hit for ${gameId}`);
    return gameCache.get(gameId)!;
  }

  const game = getGameById(gameId);
  if (!game) {
    console.warn(`[GameLoader] Game not found in registry: ${gameId}`);
    return null;
  }

  let html: string | null = null;

  // Try CDN first if enabled and game is on CDN
  if (USE_CDN && isGameOnCdn(gameId)) {
    html = await loadFromCdn(gameId);
  }

  // Fall back to local assets if CDN failed or not available
  if (!html && FALLBACK_TO_LOCAL) {
    html = await loadFromLocal(gameId);
  }

  // Final fallback to placeholder
  if (!html) {
    console.warn(`[GameLoader] Using placeholder for ${gameId}`);
    html = getPlaceholderGame(gameId);
  }

  // Cache the result
  if (html) {
    gameCache.set(gameId, html);
  }

  return html;
}

/**
 * Load game directly from URL (for CDN games not in registry)
 */
export async function loadGameFromUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    return await response.text();
  } catch (error) {
    console.error(`[GameLoader] Failed to load from URL: ${url}`, error);
    return null;
  }
}

/**
 * Preload all enabled games into cache
 */
export async function preloadGames(): Promise<void> {
  const games = getEnabledGames();
  const results = await Promise.allSettled(
    games.map(game => loadGameHtml(game.id))
  );

  const loaded = results.filter(r => r.status === 'fulfilled').length;
  console.log(`Preloaded ${loaded}/${games.length} games`);
}

/**
 * Clear game cache
 */
export function clearGameCache(): void {
  gameCache.clear();
}

/**
 * Check if a game is loaded in cache
 */
export function isGameCached(gameId: string): boolean {
  return gameCache.has(gameId);
}

/**
 * Get placeholder game HTML as fallback
 * Used when actual game bundle fails to load
 */
function getPlaceholderGame(gameId: string): string | null {
  const game = getGameById(gameId);
  if (!game) return null;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>${game.displayName}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%; height: 100%;
      background: #0D1321;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      color: #fff;
      overflow: hidden;
      touch-action: none;
    }
    .container {
      width: 100%; height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px;
      text-align: center;
    }
    h1 { color: #14B8A6; margin-bottom: 10px; font-size: 28px; }
    p { color: #8B93A8; margin-bottom: 20px; font-size: 16px; }
    .score { font-size: 64px; font-weight: bold; color: #F59E0B; margin: 20px 0; }
    .controls { color: #8B93A8; font-size: 14px; }
    .tap-area {
      width: 200px; height: 200px;
      background: #1A1D26;
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 24px;
      color: #14B8A6;
      margin: 20px 0;
      cursor: pointer;
      transition: transform 0.1s;
    }
    .tap-area:active { transform: scale(0.95); }
    .paused {
      position: absolute;
      top: 0; left: 0;
      width: 100%; height: 100%;
      background: rgba(13, 19, 33, 0.9);
      display: none;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      color: #14B8A6;
    }
    .paused.active { display: flex; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${game.displayName}</h1>
    <p>${game.description}</p>
    <div class="score" id="score">0</div>
    <div class="tap-area" id="tapArea">TAP!</div>
    <div class="controls">Controls: ${game.controls}</div>
  </div>
  <div class="paused" id="pauseOverlay">PAUSED</div>

  <script>
    let score = 0;
    let paused = false;

    document.getElementById('tapArea').addEventListener('click', () => {
      if (paused) return;
      score += 10;
      document.getElementById('score').textContent = score;
      if (window.GameSDK) {
        window.GameSDK.setScore(score);
      }
    });

    window.addEventListener('gamesdk:pause', () => {
      paused = true;
      document.getElementById('pauseOverlay').classList.add('active');
    });

    window.addEventListener('gamesdk:resume', () => {
      paused = false;
      document.getElementById('pauseOverlay').classList.remove('active');
    });
  </script>
</body>
</html>
  `.trim();
}
