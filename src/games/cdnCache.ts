import * as FileSystem from 'expo-file-system/legacy';
import { CDN_CACHE_TTL, getCdnGameUrl, isGameOnCdn } from './cdn';

const CACHE_DIR = FileSystem.cacheDirectory ? `${FileSystem.cacheDirectory}cdn-html/` : null;
let cacheDirReady: Promise<void> | null = null;

const inflightRequests = new Map<string, Promise<string | null>>();
const memoryCache = new Map<string, { html: string; ts: number }>();

function hashString(input: string): string {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

function isFresh(timestampMs: number): boolean {
  return Date.now() - timestampMs < CDN_CACHE_TTL;
}

async function ensureCacheDir(): Promise<void> {
  if (!CACHE_DIR) return;
  if (!cacheDirReady) {
    cacheDirReady = FileSystem.makeDirectoryAsync(CACHE_DIR, { intermediates: true }).catch(() => {
      // Ignore cache directory failures and fall back to network.
    });
  }
  await cacheDirReady;
}

function getCachePath(cacheKey: string): string | null {
  if (!CACHE_DIR) return null;
  return `${CACHE_DIR}${cacheKey}.html`;
}

async function readFromDisk(cacheKey: string): Promise<string | null> {
  const path = getCachePath(cacheKey);
  if (!path) return null;

  await ensureCacheDir();

  const info = await FileSystem.getInfoAsync(path);
  if (!info.exists || !info.modificationTime) return null;

  const mtimeMs = info.modificationTime * 1000;
  if (!isFresh(mtimeMs)) {
    FileSystem.deleteAsync(path, { idempotent: true }).catch(() => {});
    return null;
  }

  try {
    return await FileSystem.readAsStringAsync(path);
  } catch {
    return null;
  }
}

async function writeToDisk(cacheKey: string, html: string): Promise<void> {
  const path = getCachePath(cacheKey);
  if (!path) return;

  await ensureCacheDir();
  await FileSystem.writeAsStringAsync(path, html);
}

export function getCdnCacheKey(gameId: string, bundleUrl?: string | null): string {
  if (bundleUrl) {
    return `${gameId}-${hashString(bundleUrl)}`;
  }
  return gameId;
}

/**
 * Minimal injection - just viewport and base styles
 * Let games handle their own layout and audio
 */
const MINIMAL_INJECT = `
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
<style>
  html, body {
    margin: 0;
    padding: 0;
    background: #0D1321;
    overflow: hidden;
  }
</style>
`;

/**
 * Strip unwanted HTML elements from game pages
 * CONSERVATIVE approach - only remove clearly non-game elements
 * DO NOT remove generic tags like <section>, <p>, <h1> as games might use them
 */
function stripGameHtml(html: string): string {
  // Only remove elements that are CLEARLY not part of games
  // Be very conservative to avoid breaking games

  // Remove cookie/GDPR banners
  html = html.replace(/<div[^>]*class="[^"]*(?:cookie|gdpr|consent)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');

  // Remove install/download prompts
  html = html.replace(/<div[^>]*class="[^"]*(?:install-prompt|pwa-prompt|download-prompt)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');

  // Remove social sharing buttons
  html = html.replace(/<div[^>]*class="[^"]*(?:share-buttons|social-links)[^"]*"[^>]*>[\s\S]*?<\/div>/gi, '');

  // Inject minimal styles right after <head>
  if (html.includes('<head>')) {
    html = html.replace('<head>', '<head>' + MINIMAL_INJECT);
  } else if (html.includes('<HEAD>')) {
    html = html.replace('<HEAD>', '<HEAD>' + MINIMAL_INJECT);
  }

  return html;
}

export async function loadCdnGameHtml(
  gameId: string,
  bundleUrl?: string | null
): Promise<string | null> {
  const cacheKey = getCdnCacheKey(gameId, bundleUrl);

  const memory = memoryCache.get(cacheKey);
  if (memory && isFresh(memory.ts)) {
    return stripGameHtml(memory.html);
  }

  const inflight = inflightRequests.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const request = (async () => {
    const disk = await readFromDisk(cacheKey);
    if (disk) {
      memoryCache.set(cacheKey, { html: disk, ts: Date.now() });
      return stripGameHtml(disk);
    }

    const url = bundleUrl ?? (isGameOnCdn(gameId) ? getCdnGameUrl(gameId) : null);
    if (!url) return null;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'text/html' },
      });

      if (!response.ok) return null;

      const html = await response.text();
      memoryCache.set(cacheKey, { html, ts: Date.now() });
      writeToDisk(cacheKey, html).catch(() => {});
      return stripGameHtml(html);
    } catch {
      return null;
    } finally {
      clearTimeout(timeoutId);
    }
  })();

  inflightRequests.set(cacheKey, request);
  const result = await request;
  inflightRequests.delete(cacheKey);
  return result;
}
