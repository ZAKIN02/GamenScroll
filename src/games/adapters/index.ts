/**
 * Game SDK Adapters
 *
 * Each adapter hooks into a specific game's score system and maps
 * keyboard controls to touch events.
 */

// Adapter that gets injected after the game loads
export type GameAdapter = string;

// Helper to create proper KeyboardEvent
const KEYBOARD_EVENT_HELPER = `
function sendKey(keyCode, key) {
  var event = new KeyboardEvent('keydown', {
    keyCode: keyCode,
    which: keyCode,
    key: key || String.fromCharCode(keyCode),
    code: key || 'Key' + String.fromCharCode(keyCode),
    bubbles: true,
    cancelable: true
  });
  document.dispatchEvent(event);
}
`;

// Pac-Man adapter - hooks into game score variable, swipe controls
export const PACMAN_ADAPTER: GameAdapter = `
(function() {
  ${KEYBOARD_EVENT_HELPER}
  console.log('[Adapter] Pac-Man adapter starting...');

  // Force the game to think audio is loaded
  function forceAudioLoaded() {
    console.log('[Adapter] Forcing audio loaded state...');

    // If PACMAN exists and has audio loading state, force it
    if (typeof PACMAN !== 'undefined') {
      // Try to mark audio as loaded
      if (PACMAN.audio) {
        if (PACMAN.audio.loaded !== undefined) PACMAN.audio.loaded = true;
        if (PACMAN.audio.loading !== undefined) PACMAN.audio.loading = false;
      }
      // Force ready state if there's a loading counter
      if (typeof PACMAN.loadedCount !== 'undefined') {
        PACMAN.loadedCount = 999; // High number to pass any checks
      }
      if (typeof PACMAN.toLoad !== 'undefined') {
        PACMAN.toLoad = 0;
      }
    }

    // Also try global audio loading vars
    if (typeof soundsLoaded !== 'undefined') window.soundsLoaded = true;
    if (typeof audioLoaded !== 'undefined') window.audioLoaded = true;
    if (typeof assetsLoaded !== 'undefined') window.assetsLoaded = true;
    if (typeof loadCount !== 'undefined') window.loadCount = 999;
  }

  // Try to force start the game
  function tryForceStart() {
    console.log('[Adapter] Attempting to force start game...');

    // Try various start methods
    if (typeof PACMAN !== 'undefined') {
      if (PACMAN.init) PACMAN.init();
      if (PACMAN.start) PACMAN.start();
      if (PACMAN.startGame) PACMAN.startGame();
      if (PACMAN.newGame) PACMAN.newGame();
      if (PACMAN.game && PACMAN.game.start) PACMAN.game.start();
    }

    // Try global start functions
    if (typeof init === 'function') init();
    if (typeof start === 'function') start();
    if (typeof startGame === 'function') startGame();
    if (typeof newGame === 'function') newGame();

    // Click any visible start/play elements
    var clickTargets = document.querySelectorAll(
      '.start-btn, .play-btn, #startButton, #playButton, ' +
      '[class*="start"], [class*="play"], [onclick*="start"], [onclick*="play"]'
    );
    clickTargets.forEach(function(el) {
      if (el.offsetParent !== null) { // visible
        console.log('[Adapter] Clicking:', el);
        el.click();
      }
    });

    // Simulate keyboard press to start (many games start on any key)
    sendKey(32, ' '); // Space
    sendKey(13, 'Enter'); // Enter
  }

  // Wait for game to load with timeout protection
  var attempts = 0;
  var maxAttempts = 50; // 5 seconds max
  var forceStartAttempts = 0;
  var checkReady = setInterval(function() {
    attempts++;

    // Keep trying to force audio loaded
    forceAudioLoaded();

    if (typeof PACMAN !== 'undefined' && PACMAN.game) {
      clearInterval(checkReady);
      initAdapter();
    } else if (attempts >= maxAttempts) {
      clearInterval(checkReady);
      console.warn('[Adapter] Pac-Man timeout, attempting force start...');
      // Keep trying to force start every 500ms
      var forceInterval = setInterval(function() {
        forceStartAttempts++;
        forceAudioLoaded();
        tryForceStart();
        // Check if game started
        if (typeof PACMAN !== 'undefined' && PACMAN.game) {
          clearInterval(forceInterval);
          initAdapter();
        } else if (forceStartAttempts >= 10) {
          clearInterval(forceInterval);
          console.error('[Adapter] Pac-Man failed to start');
        }
      }, 500);
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Pac-Man loaded and initialized');
    var lastScore = 0;
    var gameOverSent = false;

    // Poll score changes
    var scoreInterval = setInterval(function() {
      if (PACMAN.user && typeof PACMAN.user.score === 'number') {
        if (PACMAN.user.score !== lastScore) {
          lastScore = PACMAN.user.score;
          if (window.GameSDK) GameSDK.setScore(lastScore);
        }
      }
    }, 100);

    // Detect game over (all lives lost)
    var gameOverInterval = setInterval(function() {
      if (gameOverSent) return;
      if (PACMAN.user && PACMAN.user.getLives && PACMAN.user.getLives() <= 0) {
        gameOverSent = true;
        clearInterval(scoreInterval);
        clearInterval(gameOverInterval);
        if (window.GameSDK) GameSDK.gameOver('failed');
      }
    }, 500);

    // Swipe controls instead of D-pad
    var startX = 0, startY = 0;
    document.addEventListener('touchstart', function(e) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    });

    document.addEventListener('touchend', function(e) {
      if (startX === 0 && startY === 0) return;
      var endX = e.changedTouches[0].clientX;
      var endY = e.changedTouches[0].clientY;
      var dx = endX - startX;
      var dy = endY - startY;

      // Determine swipe direction (need minimum 20px movement)
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 20) {
        sendKey(dx > 0 ? 39 : 37, dx > 0 ? 'ArrowRight' : 'ArrowLeft');
        if (window.GameSDK) GameSDK.haptic('light');
      } else if (Math.abs(dy) > 20) {
        sendKey(dy > 0 ? 40 : 38, dy > 0 ? 'ArrowDown' : 'ArrowUp');
        if (window.GameSDK) GameSDK.haptic('light');
      }
      startX = startY = 0;
    });

    if (window.GameSDK) GameSDK.setScore(0);
  }
})();
`;

// 2048 / Tile-Merge adapter
export const TILE_MERGE_ADAPTER: GameAdapter = `
(function() {
  var attempts = 0;
  var maxAttempts = 100;
  var checkReady = setInterval(function() {
    attempts++;
    if (typeof GameManager !== 'undefined') {
      clearInterval(checkReady);
      initAdapter();
    } else if (attempts >= maxAttempts) {
      clearInterval(checkReady);
      console.warn('[Adapter] 2048 failed to initialize');
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] 2048 loaded');
    var gameOverSent = false;

    // Hook into GameManager
    var origAddScore = GameManager.prototype.addScore;
    GameManager.prototype.addScore = function(score) {
      origAddScore.call(this, score);
      if (window.GameSDK) GameSDK.setScore(this.score);
    };

    // Hook into game over
    var origActuate = GameManager.prototype.actuate;
    GameManager.prototype.actuate = function() {
      origActuate.call(this);
      if (this.over && !gameOverSent) {
        gameOverSent = true;
        if (window.GameSDK) GameSDK.gameOver(this.won ? 'completed' : 'failed');
      }
    };

    if (window.GameSDK) GameSDK.setScore(0);
  }
})();
`;

// Hextris adapter
export const HEXTRIS_ADAPTER: GameAdapter = `
(function() {
  ${KEYBOARD_EVENT_HELPER}
  var attempts = 0;
  var maxAttempts = 100;
  var checkReady = setInterval(function() {
    attempts++;
    if (typeof score !== 'undefined') {
      clearInterval(checkReady);
      initAdapter();
    } else if (attempts >= maxAttempts) {
      clearInterval(checkReady);
      console.warn('[Adapter] Hextris failed to initialize');
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Hextris loaded');
    var lastScore = 0;
    var gameOverSent = false;

    var pollInterval = setInterval(function() {
      if (typeof score === 'number' && score !== lastScore) {
        lastScore = score;
        if (window.GameSDK) GameSDK.setScore(lastScore);
      }
      if (!gameOverSent && typeof gameState !== 'undefined' && gameState === 2) {
        gameOverSent = true;
        clearInterval(pollInterval);
        if (window.GameSDK) GameSDK.gameOver('failed');
      }
    }, 100);

    // Touch controls - left/right tap zones
    document.addEventListener('touchstart', function(e) {
      var x = e.touches[0].clientX;
      var width = window.innerWidth;
      if (x < width / 2) {
        sendKey(37, 'ArrowLeft');
      } else {
        sendKey(39, 'ArrowRight');
      }
      if (window.GameSDK) GameSDK.haptic('light');
    });

    if (window.GameSDK) GameSDK.setScore(0);
  }
})();
`;

// Flappy Bird adapter
export const FLAPPY_ADAPTER: GameAdapter = `
(function() {
  var checkReady = setInterval(function() {
    if (document.querySelector('canvas')) {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Flappy loaded');
    var lastScore = 0;

    // Try to find score element or variable
    setInterval(function() {
      var scoreEl = document.querySelector('.score, #score, [class*="score"]');
      if (scoreEl) {
        var s = parseInt(scoreEl.textContent);
        if (!isNaN(s) && s !== lastScore) {
          lastScore = s;
          GameSDK.setScore(lastScore);
        }
      }
    }, 100);

    // Tap anywhere to flap
    document.addEventListener('touchstart', function(e) {
      e.preventDefault();
      document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 32 })); // space
      document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      GameSDK.haptic('light');
    });

    GameSDK.setScore(0);
  }
})();
`;

// Dino Run adapter
export const DINO_ADAPTER: GameAdapter = `
(function() {
  var checkReady = setInterval(function() {
    if (typeof Runner !== 'undefined') {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Dino Run loaded');
    var lastScore = 0;

    setInterval(function() {
      if (Runner.instance_ && Runner.instance_.distanceRan) {
        var s = Math.floor(Runner.instance_.distanceRan);
        if (s !== lastScore) {
          lastScore = s;
          GameSDK.setScore(lastScore);
        }
      }
      if (Runner.instance_ && Runner.instance_.crashed) {
        GameSDK.gameOver('failed');
      }
    }, 100);

    // Tap to jump
    document.addEventListener('touchstart', function(e) {
      e.preventDefault();
      document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 32 }));
      GameSDK.haptic('light');
    });

    GameSDK.setScore(0);
  }
})();
`;

// Minesweeper adapter - hook into score and game over
export const MINESWEEPER_ADAPTER: GameAdapter = `
(function() {
  console.log('[Adapter] Minesweeper loaded');

  // Hide game-specific UI elements (let GameSDK handle fullscreen)
  var style = document.createElement('style');
  style.textContent = \`
    /* Hide minesweeper-specific UI */
    .settings, .help, .about, .menu, .sidebar, .modal,
    h1, h2, h3, .title, .subtitle,
    button:not([class*="cell"]):not([class*="mine"]):not([class*="tile"]),
    input, select, label, form {
      display: none !important;
    }
  \`;
  document.head.appendChild(style);

  var revealed = 0;

  // Track revealed cells as score
  document.addEventListener('click', function(e) {
    setTimeout(function() {
      var cells = document.querySelectorAll('.revealed, .cell-revealed, [class*="revealed"]');
      if (cells.length !== revealed) {
        revealed = cells.length;
        GameSDK.setScore(revealed);
      }
    }, 100);
  });

  // Check for game over (mine hit or win)
  setInterval(function() {
    if (document.querySelector('.game-over, .lost, [class*="lost"]')) {
      GameSDK.gameOver('failed');
    }
    if (document.querySelector('.won, .victory, [class*="won"]')) {
      GameSDK.gameOver('completed');
    }
  }, 500);

  GameSDK.setScore(0);
})();
`;

// Brick Break adapter - hide UI, let GameSDK handle fullscreen
export const BRICK_BREAK_ADAPTER: GameAdapter = `
(function() {
  // Hide game-specific UI elements (let GameSDK handle fullscreen)
  var style = document.createElement('style');
  style.textContent = \`
    /* Hide brick-break specific UI */
    header, footer, nav, .header, .footer, .menu, .navbar,
    h1, h2, h3, .title, button:not(#btn_start):not(#btn_pause),
    .instructions, .help, .about, [class*="help"], [class*="about"],
    a, p:not(.score-display) {
      display: none !important;
    }
  \`;
  document.head.appendChild(style);

  var checkReady = setInterval(function() {
    if (document.querySelector('canvas')) {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Brick Break loaded');
    var lastScore = 0;

    setInterval(function() {
      var scoreEl = document.querySelector('.score, #score, [class*="score"]');
      if (scoreEl) {
        var s = parseInt(scoreEl.textContent.replace(/[^0-9]/g, ''));
        if (!isNaN(s) && s !== lastScore) {
          lastScore = s;
          GameSDK.setScore(lastScore);
        }
      }
    }, 100);

    // Touch to move paddle
    document.addEventListener('touchmove', function(e) {
      e.preventDefault();
      var touch = e.touches[0];
      var evt = new MouseEvent('mousemove', {
        clientX: touch.clientX,
        clientY: touch.clientY
      });
      document.dispatchEvent(evt);
    }, { passive: false });

    // Auto-start game
    setTimeout(function() {
      var startBtn = document.getElementById('btn_start');
      if (startBtn) startBtn.click();
    }, 500);

    // Detect game over (look for "Game Over" text or game over state)
    var gameOverSent = false;
    setInterval(function() {
      if (gameOverSent) return;
      // Check for game over text or modal
      var gameOverEl = document.body.innerText.includes('Game Over') ||
                       document.querySelector('.game-over, [class*="gameover"], [class*="game-over"]');
      if (gameOverEl) {
        gameOverSent = true;
        GameSDK.gameOver('failed');
      }
    }, 500);

    GameSDK.setScore(0);
  }
})();
`;

// Falling Blocks (Tetris) adapter - hide UI, let GameSDK handle fullscreen
export const FALLING_BLOCKS_ADAPTER: GameAdapter = `
(function() {
  // Hide game-specific UI elements (let GameSDK handle fullscreen)
  var style = document.createElement('style');
  style.textContent = \`
    /* Hide falling-blocks specific UI */
    header, footer, nav, .header, .footer, .menu,
    h1, h2, h3, .title, .instructions, .help,
    button:not(#btn_start):not(#btn_pause),
    a, p, .description, [class*="help"] {
      display: none !important;
    }
  \`;
  document.head.appendChild(style);

  var checkReady = setInterval(function() {
    if (document.querySelector('canvas') || document.querySelector('.game-board') || document.getElementById('TetrisDIV')) {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Falling Blocks loaded');
    var lastScore = 0;

    setInterval(function() {
      var scoreEl = document.querySelector('.score, #score, [class*="score"]');
      if (scoreEl) {
        var s = parseInt(scoreEl.textContent.replace(/[^0-9]/g, ''));
        if (!isNaN(s) && s !== lastScore) {
          lastScore = s;
          GameSDK.setScore(lastScore);
        }
      }
    }, 100);

    // Auto-start
    setTimeout(function() {
      var startBtn = document.getElementById('btn_start');
      if (startBtn) startBtn.click();
    }, 500);

    // Swipe controls
    var startX, startY;
    document.addEventListener('touchstart', function(e) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    });

    document.addEventListener('touchend', function(e) {
      if (!startX || !startY) return;
      var endX = e.changedTouches[0].clientX;
      var endY = e.changedTouches[0].clientY;
      var dx = endX - startX;
      var dy = endY - startY;

      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 30) {
          document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 39 }));
        } else if (dx < -30) {
          document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 37 }));
        }
      } else {
        if (dy > 30) {
          document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 40 }));
        } else if (dy < -30) {
          document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 38 }));
        }
      }
      GameSDK.haptic('light');
      startX = startY = null;
    });

    // Tap to rotate
    document.addEventListener('click', function() {
      document.dispatchEvent(new KeyboardEvent('keydown', { keyCode: 38 }));
    });

    // Detect game over
    var gameOverSent = false;
    setInterval(function() {
      if (gameOverSent) return;
      var gameOverEl = document.body.innerText.includes('Game Over') ||
                       document.querySelector('.game-over, [class*="gameover"], [class*="game-over"]');
      if (gameOverEl) {
        gameOverSent = true;
        GameSDK.gameOver('failed');
      }
    }, 500);

    GameSDK.setScore(0);
  }
})();
`;

// Slither adapter - touch controls via direct touch movement
export const SLITHER_ADAPTER: GameAdapter = `
(function() {
  var checkReady = setInterval(function() {
    if (document.querySelector('canvas')) {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Slither loaded');
    var lastScore = 0;

    // Poll for snake length as score
    setInterval(function() {
      if (window.game && window.game.state && window.game.state.states) {
        var state = window.game.state.getCurrentState();
        if (state && state.player && state.player.sections) {
          var score = state.player.sections.length * 10;
          if (score !== lastScore) {
            lastScore = score;
            GameSDK.setScore(lastScore);
          }
        }
      }
    }, 200);

    // Direct touch control - touch position controls snake direction
    document.addEventListener('touchmove', function(e) {
      e.preventDefault();
      var touch = e.touches[0];
      var canvas = document.querySelector('canvas');
      if (canvas) {
        canvas.dispatchEvent(new MouseEvent('mousemove', {
          clientX: touch.clientX,
          clientY: touch.clientY,
          bubbles: true
        }));
      }
    }, { passive: false });

    GameSDK.setScore(0);
  }
})();
`;

// Agar adapter - touch controls via direct touch movement
export const AGAR_ADAPTER: GameAdapter = `
(function() {
  var checkReady = setInterval(function() {
    if (document.querySelector('canvas')) {
      clearInterval(checkReady);
      initAdapter();
    }
  }, 100);

  function initAdapter() {
    console.log('[Adapter] Agar loaded');
    var lastScore = 0;

    // Poll for score (player size)
    setInterval(function() {
      var scoreEl = document.querySelector('.score, #score, [id*="score"]');
      if (scoreEl) {
        var s = parseInt(scoreEl.textContent);
        if (!isNaN(s) && s !== lastScore) {
          lastScore = s;
          GameSDK.setScore(lastScore);
        }
      }
    }, 200);

    // Direct touch control - touch position controls blob direction
    document.addEventListener('touchmove', function(e) {
      e.preventDefault();
      var touch = e.touches[0];
      var canvas = document.querySelector('canvas');
      if (canvas) {
        canvas.dispatchEvent(new MouseEvent('mousemove', {
          clientX: touch.clientX,
          clientY: touch.clientY,
          bubbles: true
        }));
      }
    }, { passive: false });

    GameSDK.setScore(0);
  }
})();
`;

// Map of game slugs to their adapters
export const GAME_ADAPTERS: Record<string, GameAdapter> = {
  'pacman': PACMAN_ADAPTER,
  'slither': SLITHER_ADAPTER,
  'agar': AGAR_ADAPTER,
  'tile-merge': TILE_MERGE_ADAPTER,
  'hextris': HEXTRIS_ADAPTER,
  'flappy': FLAPPY_ADAPTER,
  'dino-run': DINO_ADAPTER,
  'minesweeper': MINESWEEPER_ADAPTER,
  'brick-break': BRICK_BREAK_ADAPTER,
  'falling-blocks': FALLING_BLOCKS_ADAPTER,
};

// Get adapter for a game
export function getGameAdapter(gameSlug: string): GameAdapter | null {
  return GAME_ADAPTERS[gameSlug] || null;
}
