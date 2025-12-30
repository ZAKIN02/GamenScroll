import React, { useCallback, useEffect, useRef, useState, memo, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  AppState,
  AppStateStatus,
  Pressable,
} from 'react-native';
import PagerView from 'react-native-pager-view';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn } from 'react-native-reanimated';

import { useTheme } from '../src/context/ThemeContext';
import { useGamification } from '../src/context/GamificationContext';
import { spacing } from '../src/theme/spacing';
import { getGameCategory } from '../src/components';
import { GameInfoModal } from '../src/components/Modal';
import { useHaptics } from '../src/hooks/useHaptics';
import { usePlayer, generateSessionId } from '../src/hooks/usePlayer';
import { ScreenShakeProvider, useScreenShakeContext } from '../src/hooks/useScreenShake';
import { WebGameContainer } from '../src/games';
import { FlashProvider, useFlashContext, MilestoneCelebration, FloatingPoints } from '../src/components/effects';
import type { GameOverPayload } from '../src/games';
import { hasLocalGame, loadLocalGame } from '../src/games/localGames';
import { fetchPaginatedFeed, feedItemToFeedGame, resetSessionSeed, type FeedGame } from '../src/api/client';
import { isGameOnCdn, getCdnGameUrl, CDN_GAMES, CDN_GAME_INFO } from '../src/games/cdn';
import { getCdnCacheKey, loadCdnGameHtml } from '../src/games/cdnCache';
import { getGameAdapter } from '../src/games/adapters';
import { NATIVE_GAMES, isNativeGame, getNativeGame } from '../src/games/native';

// Extracted components
import {
  GameDetails,
  FloatingScore,
  SwipeHint,
  PauseOverlay,
} from '../src/components/feed';

const FEED_PAGE_SIZE = 10;
const FEED_PREFETCH_THRESHOLD = 4;
const FEED_WINDOW_SIZE = 60;
const FEED_KEEP_BEHIND = 12;
const PREFETCH_AHEAD = 2;
const PAGE_BUFFER = 1;
const FEED_API_TIMEOUT_MS = 2500;
const MAX_SEEN_IDS = 240;

// LRU-style cache for game HTML bundles (max 20 games in memory)
const MAX_GAME_CACHE_SIZE = 20;
const gameHtmlCache = new Map<string, string>();

function getCachedGameHtml(cacheKey: string): string | null {
  return gameHtmlCache.get(cacheKey) ?? null;
}

function setCachedGameHtml(cacheKey: string, html: string): void {
  // If cache is full, remove oldest entry (first key)
  if (gameHtmlCache.size >= MAX_GAME_CACHE_SIZE) {
    const firstKey = gameHtmlCache.keys().next().value;
    if (firstKey) {
      gameHtmlCache.delete(firstKey);
    }
  }
  // Move to end (most recent) by deleting and re-adding
  gameHtmlCache.delete(cacheKey);
  gameHtmlCache.set(cacheKey, html);
}

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildCdnFeedGames(gameIds: string[]): FeedGame[] {
  return gameIds.map((gameId) => {
    const info = CDN_GAME_INFO[gameId];
    return {
      gameId,
      name: info?.name ?? gameId,
      description: info?.description ?? null,
      controls: info?.controls ?? 'tap',
      orientation: info?.orientation ?? 'portrait',
      engine: null,
      durationSeconds: null,
      bundleUrl: getCdnGameUrl(gameId),
      bundleSizeKb: null,
    };
  });
}

// Build native game entries (native React Native games, not WebView)
function buildNativeFeedGames(): FeedGame[] {
  return NATIVE_GAMES.map((game) => ({
    gameId: game.id,
    name: game.name,
    description: game.description,
    controls: game.controls,
    orientation: 'portrait',
    engine: 'native',
    durationSeconds: null,
    bundleUrl: null, // Native games don't need bundle URLs
    bundleSizeKb: null,
  }));
}

// ============================================================================
// GAME PAGE - Memoized for performance
// ============================================================================

interface GamePageProps {
  game: FeedGame;
  isActive: boolean;
  isVisible: boolean;
  muted: boolean;
  reducedMotion: boolean;
  onReady: (gameId: string) => void;
  onScoreUpdate: (gameId: string, score: number) => void;
  onGameOver: (gameId: string, payload: GameOverPayload) => void;
  onError: (gameId: string, error: string) => void;
}

// Native Game Page - renders native React Native games
interface NativeGamePageProps {
  game: FeedGame;
  isActive: boolean;
  isVisible: boolean;
  onScoreUpdate: (gameId: string, score: number) => void;
  onGameOver: (gameId: string, payload: GameOverPayload) => void;
}

const NativeGamePage = memo(function NativeGamePage({
  game,
  isActive,
  isVisible,
  onScoreUpdate,
  onGameOver,
}: NativeGamePageProps) {
  const { colors } = useTheme();
  const nativeGame = getNativeGame(game.gameId);

  const handleScoreUpdate = useCallback((score: number) => {
    onScoreUpdate(game.gameId, score);
  }, [onScoreUpdate, game.gameId]);

  const handleGameOver = useCallback((score: number) => {
    onGameOver(game.gameId, {
      finalScore: score,
      reason: 'completed',
      stats: {},
    });
  }, [onGameOver, game.gameId]);

  if (!nativeGame) {
    return (
      <View style={styles.missingBundle}>
        <Text style={[styles.missingTitle, { color: colors.textPrimary }]}>
          Game not found
        </Text>
      </View>
    );
  }

  if (!isActive || !isVisible) {
    return (
      <View style={styles.missingBundle}>
        <Text style={[styles.missingTitle, { color: colors.textPrimary }]}>
          {nativeGame.name}
        </Text>
      </View>
    );
  }

  const NativeGameComponent = nativeGame.component;
  return (
    <NativeGameComponent
      onGameOver={handleGameOver}
      onScoreUpdate={handleScoreUpdate}
    />
  );
});

// WebView Game Page - renders WebView-based games
const GamePage = memo(function GamePage({
  game,
  isActive,
  isVisible,
  muted,
  reducedMotion,
  onReady,
  onScoreUpdate,
  onGameOver,
  onError,
}: GamePageProps) {
  const { colors } = useTheme();

  const [htmlContent, setHtmlContent] = useState<string | null>(null);
  const [baseUrl, setBaseUrl] = useState<string | undefined>(undefined);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const handleReady = useCallback(() => {
    onReady(game.gameId);
  }, [onReady, game.gameId]);

  const handleScoreUpdate = useCallback((score: number) => {
    onScoreUpdate(game.gameId, score);
  }, [onScoreUpdate, game.gameId]);

  const handleGameOver = useCallback((payload: GameOverPayload) => {
    onGameOver(game.gameId, payload);
  }, [onGameOver, game.gameId]);

  const handleError = useCallback((message: string) => {
    onError(game.gameId, message);
  }, [onError, game.gameId]);

  useEffect(() => {

    let cancelled = false;
    setIsLoading(true);
    setFetchError(null);

    async function loadGame() {
      console.log(`[GamePage] Loading game: ${game.gameId}, bundleUrl: ${game.bundleUrl}`);
      const bundleUrl =
        game.bundleUrl || (isGameOnCdn(game.gameId) ? getCdnGameUrl(game.gameId) : null);
      const cacheKey = getCdnCacheKey(game.gameId, bundleUrl);
      const urlBaseDir = bundleUrl ? bundleUrl.substring(0, bundleUrl.lastIndexOf('/') + 1) : undefined;

      // Check cache first (saves network requests)
      const cached = getCachedGameHtml(cacheKey);
      if (cached) {
        if (!cancelled) {
          setBaseUrl(urlBaseDir);
          setHtmlContent(cached);
          setIsLoading(false);
        }
        return;
      }

      if (hasLocalGame(game.gameId)) {
        try {
          const html = await loadLocalGame(game.gameId);
          if (!cancelled && html) {
            setCachedGameHtml(cacheKey, html);
            setHtmlContent(html);
            setIsLoading(false);
            return;
          }
        } catch (err) {
          console.warn('Local game load failed, falling back to network:', err);
        }
      }

      if (!bundleUrl) {
        if (!cancelled) {
          setFetchError('Ingen bundle tilgjengelig');
          setIsLoading(false);
        }
        return;
      }

      try {
        const cachedHtml = await loadCdnGameHtml(game.gameId, bundleUrl);
        if (!cachedHtml) {
          throw new Error('Nettverksfeil');
        }

        let html = cachedHtml;

        // Inject game-specific adapter if available
        const adapter = getGameAdapter(game.gameId);
        if (adapter) {
          // Insert adapter script before </body>
          const adapterScript = `<script>${adapter}</script>`;
          if (html.includes('</body>')) {
            html = html.replace('</body>', `${adapterScript}</body>`);
          } else {
            html += adapterScript;
          }
        }

        if (!cancelled) {
          // Calculate base URL for relative paths (remove filename from bundleUrl)
          console.log(`[GamePage] Loaded ${game.gameId}, baseUrl: ${urlBaseDir}, html length: ${html.length}`);
          setBaseUrl(urlBaseDir);
          // Cache the loaded game HTML
          setCachedGameHtml(cacheKey, html);
          setHtmlContent(html);
          setIsLoading(false);
        }
      } catch (err) {
        console.error(`[GamePage] Failed to load ${game.gameId}:`, err);
        if (!cancelled) {
          setFetchError(err instanceof Error ? err.message : 'Nettverksfeil');
          setIsLoading(false);
        }
      }
    }

    loadGame();
    return () => { cancelled = true; };
  }, [game.gameId, game.bundleUrl]);

  if (fetchError) {
    return (
      <View style={styles.missingBundle}>
        <Text style={[styles.missingTitle, { color: colors.textPrimary }]}>
          Feil ved lasting
        </Text>
        <Text style={[styles.missingText, { color: colors.textSecondary }]}>
          {fetchError}
        </Text>
      </View>
    );
  }

  if (isLoading || !htmlContent) {
    return (
      <View style={styles.missingBundle}>
        <View style={styles.loadingIndicator}>
          <Animated.View
            entering={FadeIn.duration(300)}
            style={[styles.loadingDot, { backgroundColor: colors.accent.primary }]}
          />
        </View>
      </View>
    );
  }

  return (
    <WebGameContainer
      source={{ html: htmlContent, baseUrl }}
      isVisible={isVisible && isActive}
      onReady={handleReady}
      onScoreUpdate={handleScoreUpdate}
      onGameOver={handleGameOver}
      onError={handleError}
      muted={muted}
      reducedMotion={reducedMotion}
    />
  );
});

// ============================================================================
// MAIN FEED SCREEN CONTENT - Memoized
// ============================================================================

const FeedScreenContent = memo(function FeedScreenContent() {
  const { colors, muted, reducedMotion, isDark } = useTheme();
  const { flash } = useFlashContext();
  const { shake } = useScreenShakeContext();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { playerId, isLoading: isPlayerLoading } = usePlayer();

  const {
    recordGamePlayed,
    addCombo,
    resetCombo,
    combo,
    xp,
  } = useGamification();

  const [sessionId] = useState(() => generateSessionId());
  const [games, setGames] = useState<FeedGame[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [gamesPlayed, setGamesPlayed] = useState(0);
  const [scoresByGame, setScoresByGame] = useState<Record<string, number>>({});
  const [isPaused, setIsPaused] = useState(false);
  const [isAppActive, setIsAppActive] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [useFallbackFeed, setUseFallbackFeed] = useState(false);
  const [showInfoModal, setShowInfoModal] = useState(false);
  const [hasSwipedOnce, setHasSwipedOnce] = useState(false);
  const [showHeader, setShowHeader] = useState(true);

  const prevScoreRef = useRef(0);
  const pagerRef = useRef<PagerView>(null);
  const comboTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isPausedRef = useRef(isPaused);
  const currentGameIdRef = useRef<string | null>(null);
  const gamesMapRef = useRef<Map<string, FeedGame>>(new Map());
  const seenGameIdsRef = useRef<Set<string>>(new Set());
  const seenOrderRef = useRef<string[]>([]);
  const fallbackOrderRef = useRef<string[]>([]);
  const fallbackIndexRef = useRef(0);
  const reseedOnNextFetchRef = useRef(false);

  const currentGame = games[currentIndex];
  const currentScore = currentGame ? scoresByGame[currentGame.gameId] ?? 0 : 0;
  const resolvedPlayerId = playerId ?? 'player_demo';
  const currentAccent = useMemo(() => {
    if (!currentGame) return colors.accent.primary;
    const category = getGameCategory(currentGame.gameId);
    return colors.categories[category] ?? colors.accent.primary;
  }, [currentGame?.gameId, colors]);
  const topGradientColors = isDark
    ? (['rgba(0,0,0,0.55)', 'transparent'] as const)
    : (['rgba(0,0,0,0.35)', 'transparent'] as const);
  const bottomGradientColors = isDark
    ? (['transparent', 'rgba(0,0,0,0.75)'] as const)
    : (['transparent', 'rgba(0,0,0,0.55)'] as const);

  const rememberSeen = useCallback((gameId: string) => {
    if (seenGameIdsRef.current.has(gameId)) return;
    seenGameIdsRef.current.add(gameId);
    seenOrderRef.current.push(gameId);

    if (seenOrderRef.current.length > MAX_SEEN_IDS) {
      const excess = seenOrderRef.current.length - MAX_SEEN_IDS;
      const removed = seenOrderRef.current.splice(0, excess);
      removed.forEach((id) => seenGameIdsRef.current.delete(id));
    }
  }, []);

  const resetSeen = useCallback(() => {
    seenGameIdsRef.current.clear();
    seenOrderRef.current = [];
  }, []);

  const resetFallback = useCallback(() => {
    fallbackOrderRef.current = [];
    fallbackIndexRef.current = 0;
  }, []);

  const getNextFallbackIds = useCallback((limit: number, preserveOrder = false) => {
    const result: string[] = [];
    if (CDN_GAMES.length === 0) return result;

    while (result.length < limit) {
      if (fallbackOrderRef.current.length === 0) {
        // First batch: use priority order (clean games first)
        // Subsequent batches: shuffle for variety
        fallbackOrderRef.current = preserveOrder ? [...CDN_GAMES] : shuffleArray(CDN_GAMES);
        fallbackIndexRef.current = 0;
      }

      const order = fallbackOrderRef.current;
      const remaining = order.length - fallbackIndexRef.current;
      const take = Math.min(limit - result.length, remaining);

      result.push(...order.slice(fallbackIndexRef.current, fallbackIndexRef.current + take));
      fallbackIndexRef.current += take;

      if (fallbackIndexRef.current >= order.length) {
        fallbackOrderRef.current = [];
      }
    }

    return result;
  }, []);

  const dedupeGames = useCallback((incoming: FeedGame[], existingIds?: Set<string>) => {
    const unique: FeedGame[] = [];
    const batchIds = new Set<string>();

    incoming.forEach((game) => {
      if (!game?.gameId) return;
      // Skip if already in this batch (handles duplicates within incoming)
      if (batchIds.has(game.gameId)) return;
      // Skip if already in existing games
      if (existingIds?.has(game.gameId)) return;
      // Skip if already seen (unless allowRepeats)
      if (seenGameIdsRef.current.has(game.gameId)) return;

      batchIds.add(game.gameId);
      unique.push(game);
      rememberSeen(game.gameId);
    });
    return unique;
  }, [rememberSeen]);

  const appendGames = useCallback((incoming: FeedGame[], allowRepeats = false) => {
    let added = 0;
    setGames((prev) => {
      // Get existing game IDs to prevent duplicates
      const existingIds = new Set(prev.map(g => g.gameId));

      // Dedupe within batch and against existing games
      const batchIds = new Set<string>();
      const unique: FeedGame[] = [];

      incoming.forEach((game) => {
        if (!game?.gameId) return;
        // Always prevent duplicates within the current games array
        if (existingIds.has(game.gameId)) return;
        if (batchIds.has(game.gameId)) return;
        // Check seen history only if not allowing repeats
        if (!allowRepeats && seenGameIdsRef.current.has(game.gameId)) return;

        batchIds.add(game.gameId);
        unique.push(game);
        rememberSeen(game.gameId);
      });

      added = unique.length;
      if (unique.length === 0) return prev;
      return [...prev, ...unique];
    });
    return added;
  }, [rememberSeen]);

  // Keep refs in sync
  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    currentGameIdRef.current = currentGame?.gameId ?? null;
  }, [currentGame?.gameId]);

  useEffect(() => {
    gamesMapRef.current = new Map(games.map(g => [g.gameId, g]));
  }, [games]);

  useEffect(() => {
    if (games.length === 0) return;

    const start = currentIndex + 1;
    const end = Math.min(games.length, start + PREFETCH_AHEAD);

    for (let i = start; i < end; i += 1) {
      const game = games[i];
      if (!game) continue;

      if (hasLocalGame(game.gameId)) {
        loadLocalGame(game.gameId).catch(() => {});
        continue;
      }

      loadCdnGameHtml(game.gameId, game.bundleUrl).catch(() => {});
    }
  }, [currentIndex, games]);

  // Memoized XP progress calculation
  const xpProgress = useMemo(() => {
    return xp.currentLevelXP / (xp.currentLevelXP + xp.xpToNextLevel);
  }, [xp.currentLevelXP, xp.xpToNextLevel]);

  // Auto-hide header after inactivity (uses ref to avoid stale closure)
  const resetHeaderTimer = useCallback(() => {
    setShowHeader(true);
    if (headerTimeoutRef.current) {
      clearTimeout(headerTimeoutRef.current);
    }
    // Hide after 1.5 seconds of inactivity (reduced from 3s for cleaner gameplay)
    headerTimeoutRef.current = setTimeout(() => {
      if (!isPausedRef.current) {
        setShowHeader(false);
      }
    }, 1500);
  }, []);

  // Hide header immediately when user starts playing
  const hideHeaderNow = useCallback(() => {
    if (headerTimeoutRef.current) {
      clearTimeout(headerTimeoutRef.current);
    }
    setShowHeader(false);
  }, []);

  // Helper to filter games to only CDN-hosted games (no external URLs with ads)
  const filterToCdnGames = useCallback((games: FeedGame[]): FeedGame[] => {
    return games.filter((game) => {
      // Only allow games that are on our CDN
      if (isGameOnCdn(game.gameId)) {
        // Override bundleUrl to use our clean CDN version
        game.bundleUrl = getCdnGameUrl(game.gameId);
        return true;
      }
      // Allow games with our CDN or Supabase storage URLs
      if (game.bundleUrl) {
        const url = game.bundleUrl.toLowerCase();
        if (url.includes('r2.dev') || url.includes('supabase.co/storage')) {
          return true;
        }
      }
      // Filter out external games (tetris.com, slither.io, etc.)
      console.log('[Feed] Filtering out external game:', game.gameId, game.bundleUrl);
      return false;
    });
  }, []);

  const loadFeed = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    setHasMore(false); // No more games to load - only native
    setIsFetchingMore(false);
    setUseFallbackFeed(true);
    setHasSwipedOnce(false);
    setNextCursor(null);
    resetSeen();
    resetFallback();

    // ONLY use native React Native games - no WebView/CDN games
    console.log('[Feed] Loading ONLY native games (no WebView)');

    const nativeGames = buildNativeFeedGames();
    console.log(`[Feed] Found ${nativeGames.length} native games:`, nativeGames.map(g => g.gameId));

    if (nativeGames.length > 0) {
      setGames(nativeGames);
      setCurrentIndex(0);
      pagerRef.current?.setPageWithoutAnimation?.(0);
      setScoresByGame({});
      prevScoreRef.current = 0;
      setNextCursor(null);
      setLoadError(null);
    } else {
      setLoadError('Ingen native spill tilgjengelig.');
      setHasMore(false);
    }

    setIsLoading(false);
  }, [resetFallback, resetSeen]);

  const loadMore = useCallback(async () => {
    // Native games only - no more games to load
    // All native games are loaded upfront in loadFeed()
    if (!hasMore) return;
    setHasMore(false);
  }, [hasMore]);

  useEffect(() => {
    if (!isPlayerLoading) {
      loadFeed();
    }
  }, [isPlayerLoading, loadFeed]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state: AppStateStatus) => {
      setIsAppActive(state === 'active');
    });
    return () => subscription.remove();
  }, []);

  // Score change handler with combo system
  useEffect(() => {
    if (currentScore !== prevScoreRef.current && currentScore > 0) {
      const diff = currentScore - prevScoreRef.current;
      haptics.scorePopup(diff);

      if (diff > 0) {
        addCombo();
        haptics.comboUp(combo.current + 1);

        if (comboTimeoutRef.current) {
          clearTimeout(comboTimeoutRef.current);
        }
        comboTimeoutRef.current = setTimeout(() => {
          if (combo.current > 0) {
            haptics.comboBreak();
            resetCombo();
          }
        }, 5000);
      }
    }
    prevScoreRef.current = currentScore;
  }, [currentScore, haptics, addCombo, resetCombo, combo.current]);

  useEffect(() => {
    setIsPaused(false);
    setShowInfoModal(false);
    resetHeaderTimer();
  }, [currentIndex, resetHeaderTimer]);

  useEffect(() => {
    if (games.length <= FEED_WINDOW_SIZE) return;
    if (currentIndex <= FEED_KEEP_BEHIND) return;

    const trimCount = Math.min(games.length - FEED_WINDOW_SIZE, currentIndex - FEED_KEEP_BEHIND);
    if (trimCount <= 0) return;

    const trimmedIds = games.slice(0, trimCount).map((game) => game.gameId);
    setGames(games.slice(trimCount));

    setScoresByGame((prev) => {
      const next = { ...prev };
      trimmedIds.forEach((id) => {
        delete next[id];
      });
      return next;
    });

    setCurrentIndex((prev) => {
      const nextIndex = Math.max(prev - trimCount, 0);
      requestAnimationFrame(() => {
        pagerRef.current?.setPageWithoutAnimation?.(nextIndex);
      });
      return nextIndex;
    });
  }, [currentIndex, games]);

  useEffect(() => {
    if (isLoading || isPlayerLoading) return;
    if (loadError) return;
    if (isFetchingMore || !hasMore) return;
    if (games.length === 0) return;

    if (currentIndex >= games.length - FEED_PREFETCH_THRESHOLD) {
      loadMore();
    }
  }, [
    currentIndex,
    games.length,
    hasMore,
    isFetchingMore,
    isLoading,
    isPlayerLoading,
    loadError,
    loadMore,
  ]);

  const handlePageSelected = useCallback(
    (event: { nativeEvent: { position: number } }) => {
      setCurrentIndex(event.nativeEvent.position);
      setHasSwipedOnce(true);
      haptics.selection();
    },
    [haptics]
  );

  // Stable handler using refs to avoid recreating on every currentGame change
  const handleGameOver = useCallback(
    (gameId: string, payload: GameOverPayload) => {
      const game = gamesMapRef.current.get(gameId);
      if (!game) return;

      setScoresByGame((prev) => ({
        ...prev,
        [gameId]: payload.finalScore,
      }));
      setGamesPlayed((prev) => prev + 1);

      const isPerfectGame = payload.reason === 'completed' && payload.finalScore >= 100;
      recordGamePlayed(payload.finalScore, isPerfectGame);

      if (payload.reason === 'completed') {
        haptics.gameWin();
      } else {
        haptics.gameLose();
      }

      resetCombo();

      router.push({
        pathname: '/game-over',
        params: {
          score: payload.finalScore.toString(),
          gameId: gameId,
          gameName: game.name,
          playerId: resolvedPlayerId,
          sessionId,
          gamesPlayed: (gamesPlayed + 1).toString(),
        },
      });
    },
    [gamesPlayed, haptics, resolvedPlayerId, sessionId, recordGamePlayed, resetCombo]
  );

  // Stable handler using ref for currentGameId check
  const handleGameReady = useCallback(
    (gameId: string) => {
      if (currentGameIdRef.current === gameId) {
        haptics.gameStart();
        resetHeaderTimer();
      }
    },
    [haptics, resetHeaderTimer]
  );

  // Stable handler - hides header when score updates (user is playing)
  const handleScoreUpdate = useCallback((gameId: string, newScore: number) => {
    setScoresByGame((prev) => ({
      ...prev,
      [gameId]: newScore,
    }));
    // Hide game info when user starts scoring (actively playing)
    if (newScore > 0) {
      hideHeaderNow();
    }
  }, [hideHeaderNow]);

  // Stable error handler
  const handleGameError = useCallback((gameId: string, message: string) => {
    console.warn(`WebView error for ${gameId}:`, message);
  }, []);

  const togglePause = useCallback(() => {
    if (!currentGame) return;
    haptics.lightTap();
    setIsPaused((prev) => !prev);
  }, [currentGame, haptics]);

  const handleResume = useCallback(() => {
    haptics.lightTap();
    setIsPaused(false);
  }, [haptics]);

  const handleSkip = useCallback(() => {
    if (!pagerRef.current) return;
    if (currentIndex + 1 >= games.length) return;

    haptics.selection();
    setIsPaused(false);
    pagerRef.current.setPage(currentIndex + 1);
  }, [currentIndex, games.length, haptics]);

  const handleInfo = useCallback(() => {
    haptics.lightTap();
    setShowInfoModal(true);
  }, [haptics]);

  const isGameVisible = isAppActive && !showInfoModal && !isPaused;

  // Debug visibility state
  useEffect(() => {
    console.log(`[Feed] Visibility: isAppActive=${isAppActive}, showInfoModal=${showInfoModal}, isPaused=${isPaused}, isGameVisible=${isGameVisible}`);
  }, [isAppActive, showInfoModal, isPaused, isGameVisible]);

  const infoModalGame = useMemo(() => {
    if (!currentGame) return null;
    return {
      displayName: currentGame.name,
      description: currentGame.description,
      controls: currentGame.controls,
      durationSeconds: currentGame.durationSeconds,
    };
  }, [currentGame]);

  const showLoadingState = isLoading || isPlayerLoading;

  // Loading state
  if (showLoadingState) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <View style={[styles.loadingSpinner, { borderColor: colors.accent.primary }]} />
        </View>
      </View>
    );
  }

  // Error state
  if (loadError || games.length === 0) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <Feather name="wifi-off" size={48} color={colors.textTertiary} />
          <Text style={[styles.errorText, { color: colors.textSecondary }]}>
            {loadError ?? 'Ingen spill tilgjengelig akkurat nå.'}
          </Text>
          <Pressable
            style={[styles.retryBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={loadFeed}
          >
            <Feather name="refresh-cw" size={18} color={colors.textPrimary} />
            <Text style={[styles.retryBtnText, { color: colors.textPrimary }]}>Prøv igjen</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Game Pages */}
      <PagerView
        ref={pagerRef}
        style={styles.pager}
        initialPage={0}
        orientation="vertical"
        offscreenPageLimit={PAGE_BUFFER}
        onPageSelected={handlePageSelected}
      >
        {games.map((game, index) => {
          const isWithinBuffer = Math.abs(index - currentIndex) <= PAGE_BUFFER;
          const gameIsNative = isNativeGame(game.gameId);

          return (
            <View
              key={game.gameId}
              style={[styles.page, { backgroundColor: colors.surface }]}
              collapsable={false}
            >
              {isWithinBuffer ? (
                gameIsNative ? (
                  <NativeGamePage
                    game={game}
                    isActive={index === currentIndex}
                    isVisible={isGameVisible}
                    onScoreUpdate={handleScoreUpdate}
                    onGameOver={handleGameOver}
                  />
                ) : (
                  <GamePage
                    game={game}
                    isActive={index === currentIndex}
                    isVisible={isGameVisible}
                    muted={muted}
                    reducedMotion={reducedMotion}
                    onReady={handleGameReady}
                    onScoreUpdate={handleScoreUpdate}
                    onGameOver={handleGameOver}
                    onError={handleGameError}
                  />
                )
              ) : (
                <View style={styles.pagePlaceholder} />
              )}
            </View>
          );
        })}
      </PagerView>

      {/* TikTok-style Gradient Overlays */}
      <LinearGradient
        colors={topGradientColors}
        style={styles.topGradient}
        pointerEvents="none"
      />
      <LinearGradient
        colors={bottomGradientColors}
        style={styles.bottomGradient}
        pointerEvents="none"
      />

      {/* UI Overlay */}
      <View style={styles.overlay} pointerEvents="box-none">
        {/* Top bar with pause button */}
        <View style={[styles.topBar, { paddingTop: insets.top + spacing.sm }]}>
          <Pressable
            onPress={togglePause}
            style={styles.topPauseBtn}
            hitSlop={12}
          >
            <Feather
              name={isPaused ? 'play' : 'pause'}
              size={24}
              color="rgba(255,255,255,0.9)"
            />
          </Pressable>
        </View>

        {/* Game Details */}
        <GameDetails
          game={currentGame}
          visible={showHeader && !isPaused}
        />


        {/* Floating Score */}
        <View style={[styles.floatingScoreWrapper, { paddingBottom: insets.bottom + 60 }]} pointerEvents="box-none">
          <FloatingScore
            score={currentScore}
            combo={combo.current}
            multiplier={combo.multiplier}
            accentColor={currentAccent}
          />
        </View>

        {/* Floating Points */}
        <FloatingPoints
          score={currentScore}
          comboMultiplier={combo.multiplier}
        />

        {/* Swipe Hint */}
        <View style={[styles.swipeHintWrapper, { bottom: insets.bottom + 16 }]}>
          <SwipeHint visible={!hasSwipedOnce} />
        </View>
      </View>

      {/* Score Milestone Celebrations */}
      <MilestoneCelebration
        score={currentScore}
        onFlash={(color, intensity) => flash({ color, intensity })}
        onShake={(intensity) => shake({ intensity })}
      />

      {/* Pause Overlay */}
      <PauseOverlay
        visible={isPaused}
        gameName={currentGame?.name ?? ''}
        score={currentScore}
        level={xp.level}
        xpProgress={xpProgress}
        onResume={handleResume}
        onSkip={handleSkip}
        onInfo={handleInfo}
      />

      {/* Game Info Modal */}
      <GameInfoModal
        visible={showInfoModal}
        onClose={() => setShowInfoModal(false)}
        game={infoModalGame}
      />

      {/* DEV: Next Game Button */}
      {__DEV__ && (
        <Pressable
          style={[styles.devNextBtn, { bottom: insets.bottom + 120 }]}
          onPress={() => {
            if (pagerRef.current && currentIndex + 1 < games.length) {
              pagerRef.current.setPage(currentIndex + 1);
            }
          }}
        >
          <Feather name="chevron-down" size={24} color="#FFF" />
          <Text style={styles.devNextBtnText}>Neste ({currentIndex + 1}/{games.length})</Text>
        </Pressable>
      )}
    </View>
  );
});

// ============================================================================
// FEED SCREEN WRAPPER
// ============================================================================

export default function FeedScreen() {
  return (
    <FlashProvider>
      <ScreenShakeProvider style={{ flex: 1 }}>
        <FeedScreenContent />
      </ScreenShakeProvider>
    </FlashProvider>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  page: {
    flex: 1,
  },
  pagePlaceholder: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    pointerEvents: 'box-none',
  },
  topGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: '35%',
  },
  bottomGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '45%',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
  },
  topPauseBtn: {
    padding: 12,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  floatingScoreWrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  swipeHintWrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: 20,
  },
  loadingSpinner: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 3,
    borderTopColor: 'transparent',
  },
  loadingIndicator: {
    alignItems: 'center',
  },
  loadingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
    maxWidth: 260,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
    gap: 8,
  },
  retryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  missingBundle: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  missingTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: spacing.sm,
    textAlign: 'center',
  },
  missingText: {
    fontSize: 14,
    textAlign: 'center',
  },
  devNextBtn: {
    position: 'absolute',
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 100, 100, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  devNextBtnText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
