// GameFeed API Client
// Connects to the GamenScroll backend

// Use machine IP for iOS simulator (localhost doesn't work)
const DEV_HOST = '10.47.6.244';

const GAME_API_URL =
  process.env.EXPO_PUBLIC_GAME_API_URL ??
  (__DEV__ ? `http://${DEV_HOST}:3001` : 'https://api.gamefeed.app');
const FEED_API_URL =
  process.env.EXPO_PUBLIC_FEED_API_URL ??
  (__DEV__ ? `http://${DEV_HOST}:3002` : 'https://api.gamefeed.app');

export interface Game {
  id: string;
  name: string;
  description: string | null;
  controls: string | null;
  orientation?: string | null;
  engine?: string | null;
  durationSeconds: number | null;
  bundleUrl?: string | null;
  bundleSizeKb?: number | null;
}

export interface FeedGame {
  gameId: string;
  name: string;
  description: string | null;
  controls: string | null;
  orientation: string | null;
  engine: string | null;
  durationSeconds: number | null;
  bundleUrl: string | null;
  bundleSizeKb: number | null;
  // New fields for infinite scroll
  slug?: string | null;
  category?: string;
  controlScheme?: string;
}

export interface FeedResponse {
  feedId: string;
  userId: string | null;
  sessionId: string | null;
  games: FeedGame[];
}

// New paginated feed types
export interface FeedItem {
  id: string;
  slug: string | null;
  title: string;
  category: string;
  controlScheme: string;
  bundleUrl: string;
}

export interface PaginatedFeedResponse {
  items: FeedItem[];
  nextCursor: string | null;
}

export interface ScoreSubmission {
  playerId: string;
  gameId: string;
  score: number;
  durationMs?: number;
  endedReason?: string;
}

export interface ScoreResponse {
  scoreId: string;
  bestScore: number;
}

export interface AnalyticsEvent {
  type: string;
  playerId?: string;
  gameId?: string;
  sessionId?: string;
  metadata?: Record<string, unknown>;
}

export interface PlayerProgress {
  playerId: string;
  totalGamesPlayed: number;
  totalAttempts: number;
  bestScores: Array<{
    gameId: string;
    bestScore: number;
    attempts: number;
  }>;
  streak: {
    current: number;
    lastActiveDay: string | null;
  };
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    const response = await fetch(url, { ...options, headers });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Games
  async getGames(): Promise<{ games: Game[] }> {
    return this.request<{ games: Game[] }>('/v1/games');
  }

  async getGame(gameId: string): Promise<Game> {
    return this.request<Game>(`/v1/games/${gameId}`);
  }

  // Scores
  async submitScore(data: ScoreSubmission): Promise<ScoreResponse> {
    return this.request<ScoreResponse>('/v1/scores', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Analytics
  async logEvent(event: AnalyticsEvent): Promise<{ eventId: string }> {
    return this.request<{ eventId: string }>('/v1/analytics', {
      method: 'POST',
      body: JSON.stringify(event),
    });
  }

  // Players
  async getProgress(playerId: string): Promise<PlayerProgress> {
    return this.request<PlayerProgress>(`/v1/players/${playerId}/progress`);
  }

  // Health check
  async health(): Promise<{ status: string }> {
    return this.request<{ status: string }>('/health');
  }
}

export const api = new ApiClient(GAME_API_URL);

export async function fetchFeed(params: {
  userId?: string;
  sessionId?: string;
  limit?: number;
  vector?: string;
  timeoutMs?: number;
}): Promise<FeedResponse> {
  const query = new URLSearchParams();
  if (params.userId) query.set('user_id', params.userId);
  if (params.sessionId) query.set('session_id', params.sessionId);
  if (params.limit) query.set('limit', String(params.limit));
  if (params.vector) query.set('vector', params.vector);

  const url = `${FEED_API_URL}/v1/feed${query.toString() ? `?${query.toString()}` : ''}`;

  if (__DEV__) {
    console.log('[API] Fetching feed from:', url);
  }

  // Add timeout to avoid hanging when backend is unavailable
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? 10000);

  const response = await fetch(url, { signal: controller.signal }).finally(() => clearTimeout(timeoutId));

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    if (__DEV__) {
      console.log('[API] Feed error:', error);
    }
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    feed_id: string;
    user_id: string | null;
    session_id: string | null;
    games: Array<{
      game_id: string;
      name: string;
      description: string | null;
      controls: string | null;
      orientation: string | null;
      engine: string | null;
      duration_seconds: number | null;
      bundle_url: string | null;
      bundle_size_kb: number | null;
    }>;
  };

  if (__DEV__) {
    console.log('[API] Feed loaded:', data.games?.length, 'games');
  }

  return {
    feedId: data.feed_id,
    userId: data.user_id ?? null,
    sessionId: data.session_id ?? null,
    games: (data.games ?? []).map((game) => ({
      gameId: game.game_id,
      name: game.name,
      description: game.description,
      controls: game.controls,
      orientation: game.orientation,
      engine: game.engine,
      durationSeconds: game.duration_seconds,
      bundleUrl: game.bundle_url,
      bundleSizeKb: game.bundle_size_kb,
    })),
  };
}

// Session seed for deterministic feed ordering
let sessionSeed: string | null = null;

export function getSessionSeed(): string {
  if (!sessionSeed) {
    sessionSeed = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
  return sessionSeed;
}

export function resetSessionSeed(): void {
  sessionSeed = null;
}

// New paginated feed function with diversification support
export async function fetchPaginatedFeed(params: {
  limit?: number;
  cursor?: string;
  seen?: string[];
  tier?: number;
  timeoutMs?: number;
}): Promise<PaginatedFeedResponse> {
  const query = new URLSearchParams();
  query.set('seed', getSessionSeed());
  if (params.limit) query.set('limit', String(params.limit));
  if (params.cursor) query.set('cursor', params.cursor);
  if (params.seen && params.seen.length > 0) {
    query.set('seen', params.seen.slice(-50).join(',')); // Send last 50 seen
  }
  if (params.tier !== undefined) query.set('tier', String(params.tier));

  const url = `${FEED_API_URL}/v1/feed?${query.toString()}`;

  if (__DEV__) {
    console.log('[API] Fetching paginated feed from:', url);
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? 10000);

  const response = await fetch(url, { signal: controller.signal }).finally(() =>
    clearTimeout(timeoutId)
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unknown error' }));
    if (__DEV__) {
      console.log('[API] Paginated feed error:', error);
    }
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    items: Array<{
      id: string;
      slug: string | null;
      title: string;
      category: string;
      controlScheme: string;
      bundleUrl: string;
    }>;
    next_cursor: string | null;
  };

  if (__DEV__) {
    console.log('[API] Paginated feed loaded:', data.items?.length, 'items');
  }

  return {
    items: data.items ?? [],
    nextCursor: data.next_cursor ?? null,
  };
}

// Convert FeedItem to FeedGame for backward compatibility
export function feedItemToFeedGame(item: FeedItem): FeedGame {
  return {
    gameId: item.id,
    name: item.title,
    description: null,
    controls: item.controlScheme,
    orientation: null,
    engine: null,
    durationSeconds: null,
    bundleUrl: item.bundleUrl,
    bundleSizeKb: null,
    slug: item.slug,
    category: item.category,
    controlScheme: item.controlScheme,
  };
}

// Analytics helpers
export const analytics = {
  gameStart: (playerId: string, gameId: string, sessionId: string) =>
    api.logEvent({
      type: 'game_start',
      playerId,
      gameId,
      sessionId,
      metadata: { source: 'feed' },
    }),

  gameEnd: (playerId: string, gameId: string, sessionId: string, score: number) =>
    api.logEvent({
      type: 'game_end',
      playerId,
      gameId,
      sessionId,
      metadata: { score },
    }),

  swipe: (playerId: string, fromGameId: string, toGameId: string, sessionId: string) =>
    api.logEvent({
      type: 'swipe',
      playerId,
      sessionId,
      metadata: { fromGameId, toGameId },
    }),

  pauseTaken: (playerId: string, sessionId: string, gamesPlayed: number) =>
    api.logEvent({
      type: 'pause_taken',
      playerId,
      sessionId,
      metadata: { gamesPlayed },
    }),

  sessionStart: (playerId: string, sessionId: string) =>
    api.logEvent({
      type: 'session_start',
      playerId,
      sessionId,
    }),

  sessionEnd: (playerId: string, sessionId: string, gamesPlayed: number, durationMs: number) =>
    api.logEvent({
      type: 'session_end',
      playerId,
      sessionId,
      metadata: { gamesPlayed, durationMs },
    }),
};
