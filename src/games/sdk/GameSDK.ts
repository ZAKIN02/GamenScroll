/**
 * GameFeed Game SDK
 *
 * Standardized wrapper for all web-based games.
 * Injected into WebView to enable communication between game and app.
 */

// Message types for game-app communication
export interface GameMessage {
  type: 'ready' | 'score' | 'gameOver' | 'pause' | 'resume' | 'error' | 'haptic';
  payload?: unknown;
}

// Haptic feedback styles
export type HapticStyle = 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'selection';

export interface HapticPayload {
  style: HapticStyle;
}

export interface ScorePayload {
  score: number;
  timestamp: number;
}

export interface GameOverPayload {
  finalScore: number;
  reason: 'completed' | 'failed' | 'timeout';
  stats?: Record<string, unknown>;
}

// JavaScript code to inject into WebView
export const GAME_SDK_SCRIPT = `
(function() {
  // Prevent duplicate initialization
  if (window.GameSDK) return;

  console.log('[GameSDK] Starting initialization...');

  // GameFeed SDK
  window.GameSDK = {
    // State
    _initialized: false,
    _paused: false,
    _muted: false,
    _reducedMotion: false,
    _score: 0,

    // Initialize the SDK
    init: function(options) {
      options = options || {};
      this._muted = options.muted || false;
      this._reducedMotion = options.reducedMotion || false;
      this._initialized = true;
      this._postMessage({ type: 'ready' });
      console.log('[GameSDK] Initialized', options);
    },

    // Update score
    setScore: function(score) {
      this._score = score;
      this._postMessage({
        type: 'score',
        payload: { score: score, timestamp: Date.now() }
      });
    },

    // Add to score
    addScore: function(points) {
      this.setScore(this._score + points);
    },

    // Get current score
    getScore: function() {
      return this._score;
    },

    // Signal game over
    gameOver: function(reason, stats) {
      this._postMessage({
        type: 'gameOver',
        payload: {
          finalScore: this._score,
          reason: reason || 'completed',
          stats: stats || {}
        }
      });
      // Haptic feedback on game over
      this.haptic(reason === 'completed' ? 'success' : 'error');
    },

    // Pause game (called by app)
    pause: function() {
      if (this._paused) return;
      this._paused = true;
      this._postMessage({ type: 'pause' });

      // Dispatch event for game to handle
      window.dispatchEvent(new CustomEvent('gamesdk:pause'));
      console.log('[GameSDK] Paused');
    },

    // Resume game (called by app)
    resume: function() {
      if (!this._paused) return;
      this._paused = false;
      this._postMessage({ type: 'resume' });

      // Dispatch event for game to handle
      window.dispatchEvent(new CustomEvent('gamesdk:resume'));
      console.log('[GameSDK] Resumed');
    },

    // Check if paused
    isPaused: function() {
      return this._paused;
    },

    // Check if muted
    isMuted: function() {
      return this._muted;
    },

    // Check reduced motion preference
    prefersReducedMotion: function() {
      return this._reducedMotion;
    },

    // Haptic feedback - types: 'light', 'medium', 'heavy', 'success', 'error', 'selection'
    haptic: function(type) {
      type = type || 'light';
      this._postMessage({ type: 'haptic', payload: { style: type } });
      // Fallback: use vibration API if available
      if (navigator.vibrate) {
        var patterns = {
          light: [10],
          medium: [20],
          heavy: [30],
          success: [10, 50, 10, 50, 30],
          error: [50, 100, 50],
          selection: [5]
        };
        navigator.vibrate(patterns[type] || [10]);
      }
    },

    // Internal: post message to React Native
    _postMessage: function(message) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify(message));
      }
    }
  };

  // ============================================================================
  // MINIMAL STYLES - Let games handle their own layout
  // ============================================================================

  function applyMinimalStyles() {
    console.log('[GameSDK] Applying minimal styles...');

    // Only remove CLEARLY non-game elements (cookie banners, install prompts)
    var safeSelectorsToRemove = [
      '.cookie-banner',
      '.gdpr-banner',
      '.consent-banner',
      '.install-prompt',
      '.pwa-prompt',
      '[class*="cookie-consent"]',
      '[class*="gdpr-consent"]'
    ];

    safeSelectorsToRemove.forEach(function(selector) {
      try {
        document.querySelectorAll(selector).forEach(function(el) {
          el.remove();
        });
      } catch (e) {}
    });

    // Inject MINIMAL CSS - only background and banner hiding
    // DO NOT force layout on game elements - let them handle it
    var existingStyle = document.getElementById('gamesdk-base');
    if (existingStyle) existingStyle.remove();

    var style = document.createElement('style');
    style.id = 'gamesdk-base';
    style.textContent = \`
      /* Force fullscreen */
      html, body {
        margin: 0 !important;
        padding: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        overflow: hidden !important;
        background: #0D1321 !important;
      }

      /* Center and scale game container */
      body > div, body > main, body > section, body > article,
      #game, #gamecontainer, #game-container, .game-container,
      #gamescreen, #game-screen, .game-screen {
        width: 100vw !important;
        height: 100vh !important;
        max-width: 100vw !important;
        max-height: 100vh !important;
        margin: 0 auto !important;
        display: flex !important;
        justify-content: center !important;
        align-items: center !important;
      }

      /* Scale canvas to fill */
      canvas {
        max-width: 100vw !important;
        max-height: 100vh !important;
        object-fit: contain !important;
      }

      /* Hide non-game elements */
      .cookie-banner, .gdpr-banner, .consent-banner,
      .install-prompt, .pwa-prompt,
      .social, .share, .fb-share, .twitter-share,
      [class*="facebook"], [class*="twitter"], [class*="social"],
      [href*="facebook.com"], [href*="twitter.com"],
      [href*="play.google.com"], [href*="apps.apple.com"],
      [href*="itunes.apple.com"], [class*="app-store"],
      [class*="google-play"], [class*="appstore"],
      img[src*="google-play"], img[src*="app-store"],
      .site-footer, .app-badges, .store-badges,
      .download-buttons, .promo-banner, #footer, footer {
        display: none !important;
      }
    \`;
    document.head.appendChild(style);

    console.log('[GameSDK] Minimal styles applied');
  }

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  // Disable scrolling on the page (keep this - prevents scroll issues)
  document.addEventListener('touchmove', function(e) {
    // Only prevent default if not on a scrollable game element
    if (!e.target.closest('.scrollable')) {
      e.preventDefault();
    }
  }, { passive: false });

  // Prevent context menu
  document.addEventListener('contextmenu', function(e) {
    e.preventDefault();
  });

  // Handle messages from React Native
  window.addEventListener('message', function(event) {
    try {
      var data = JSON.parse(event.data);
      if (data.action === 'pause') {
        window.GameSDK.pause();
      } else if (data.action === 'resume') {
        window.GameSDK.resume();
      } else if (data.action === 'setMuted') {
        window.GameSDK._muted = data.value;
      } else if (data.action === 'setReducedMotion') {
        window.GameSDK._reducedMotion = data.value;
      }
    } catch (e) {
      // Ignore non-JSON messages
    }
  });

  // ============================================================================
  // INITIALIZATION
  // ============================================================================

  // Apply minimal styles when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyMinimalStyles);
  } else {
    applyMinimalStyles();
  }

  // Auto-detect common game over states
  var gameOverSent = false;
  window.GameSDK._gameOverInterval = setInterval(function() {
    if (gameOverSent || !window.GameSDK._initialized) return;
    var hasGameOverEl = document.querySelector('.game-over, .gameover, [class*="game-over"], [class*="gameover"], #game-over');
    if (hasGameOverEl) {
      console.log('[GameSDK] Auto-detected game over');
      gameOverSent = true;
      clearInterval(window.GameSDK._gameOverInterval);
      setTimeout(function() {
        window.GameSDK.gameOver('failed');
      }, 500);
    }
  }, 2000);

  // Cleanup function
  window.GameSDK._cleanup = function() {
    if (window.GameSDK._gameOverInterval) {
      clearInterval(window.GameSDK._gameOverInterval);
    }
  };

  console.log('[GameSDK] Loaded');
})();
`;

// Helper to wrap game HTML with SDK
export function wrapGameWithSDK(gameHtml: string, options?: {
  muted?: boolean;
  reducedMotion?: boolean;
}): string {
  const initOptions = JSON.stringify({
    muted: options?.muted ?? false,
    reducedMotion: options?.reducedMotion ?? false,
  });

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover">
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      margin: 0;
      padding: 0;
      width: 100vw;
      height: 100vh;
      overflow: hidden;
      background: #0D1321;
      touch-action: manipulation;
      -webkit-touch-callout: none;
      -webkit-user-select: none;
      user-select: none;
    }
  </style>
  <script>${GAME_SDK_SCRIPT}</script>
</head>
<body>
  ${gameHtml}
  <script>
    // Auto-initialize SDK
    if (window.GameSDK) {
      window.GameSDK.init(${initOptions});
    }
  </script>
</body>
</html>
  `.trim();
}
