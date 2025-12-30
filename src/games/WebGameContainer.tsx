import React, { useRef, useCallback, useEffect, useState, forwardRef, useImperativeHandle } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { useTheme } from '../context/ThemeContext';
import { useHaptics } from '../hooks/useHaptics';
import { GAME_SDK_SCRIPT, GameMessage, ScorePayload, GameOverPayload, HapticPayload, HapticStyle } from './sdk/GameSDK';

export interface WebGameContainerProps {
  /** Game HTML content or URL */
  source: { html: string; baseUrl?: string } | { uri: string };
  /** Called when game is ready */
  onReady?: () => void;
  /** Called when score updates */
  onScoreUpdate?: (score: number) => void;
  /** Called when game ends */
  onGameOver?: (payload: GameOverPayload) => void;
  /** Called on error */
  onError?: (error: string) => void;
  /** Whether the game is currently visible */
  isVisible?: boolean;
  /** Mute audio */
  muted?: boolean;
  /** Reduce motion for accessibility */
  reducedMotion?: boolean;
}

export interface WebGameContainerRef {
  pause: () => void;
  resume: () => void;
  restart: () => void;
  setMuted: (muted: boolean) => void;
}

export const WebGameContainer = forwardRef<WebGameContainerRef, WebGameContainerProps>(
  function WebGameContainer(
    {
      source,
      onReady,
      onScoreUpdate,
      onGameOver,
      onError,
      isVisible = true,
      muted = false,
      reducedMotion = false,
    },
    ref
  ) {
    const { colors } = useTheme();
    const haptics = useHaptics();
    const webViewRef = useRef<WebView>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isReady, setIsReady] = useState(false);

    // Map SDK haptic styles to native haptics
    const triggerHaptic = useCallback((style: HapticStyle) => {
      switch (style) {
        case 'light':
          haptics.lightTap();
          break;
        case 'medium':
          haptics.mediumTap();
          break;
        case 'heavy':
          haptics.heavyTap();
          break;
        case 'success':
          haptics.gameWin();
          break;
        case 'error':
          haptics.gameLose();
          break;
        case 'selection':
          haptics.selection();
          break;
        default:
          haptics.lightTap();
      }
    }, [haptics]);

    // Inject SDK script AFTER game content loads (so we can manipulate DOM)
    const injectedJavaScript = `
      ${GAME_SDK_SCRIPT}
      // Initialize SDK after a brief delay to ensure DOM is ready
      setTimeout(function() {
        if (window.GameSDK) {
          window.GameSDK.init({
            muted: ${muted},
            reducedMotion: ${reducedMotion}
          });
        }
      }, 100);
      true;
    `;

    // Handle messages from WebView
    const handleMessage = useCallback((event: WebViewMessageEvent) => {
      try {
        const message: GameMessage = JSON.parse(event.nativeEvent.data);

        switch (message.type) {
          case 'ready':
            setIsReady(true);
            onReady?.();
            break;
          case 'score':
            const scorePayload = message.payload as ScorePayload;
            onScoreUpdate?.(scorePayload.score);
            break;
          case 'gameOver':
            const gameOverPayload = message.payload as GameOverPayload;
            onGameOver?.(gameOverPayload);
            break;
          case 'haptic':
            const hapticPayload = message.payload as HapticPayload;
            triggerHaptic(hapticPayload.style);
            break;
          case 'error':
            onError?.(String(message.payload));
            break;
        }
      } catch (e) {
        // Ignore non-JSON messages
      }
    }, [onReady, onScoreUpdate, onGameOver, onError, triggerHaptic]);

    // Send message to WebView
    const sendMessage = useCallback((action: string, value?: unknown) => {
      if (!webViewRef.current) {
        return;
      }

      const message = JSON.stringify({ action, value });
      const js = `
        (function() {
          try {
            var event = new MessageEvent('message', { data: ${JSON.stringify(message)} });
            window.dispatchEvent(event);
          } catch (e) {}
        })();
        true;
      `;

      webViewRef.current.injectJavaScript(js);
    }, []);

    // Pause/resume based on visibility
    useEffect(() => {
      if (isReady) {
        if (isVisible) {
          sendMessage('resume');
        } else {
          sendMessage('pause');
        }
      }
    }, [isVisible, isReady, sendMessage]);

    useEffect(() => {
      if (isReady) {
        sendMessage('setMuted', muted);
        sendMessage('setReducedMotion', reducedMotion);
      }
    }, [isReady, muted, reducedMotion, sendMessage]);

    // Expose methods via ref
    useImperativeHandle(ref, () => ({
      pause: () => sendMessage('pause'),
      resume: () => sendMessage('resume'),
      restart: () => webViewRef.current?.reload(),
      setMuted: (value: boolean) => sendMessage('setMuted', value),
    }), [sendMessage]);

    return (
      <View style={styles.container}>
        <WebView
          ref={webViewRef}
          source={source}
          style={[styles.webview, { backgroundColor: colors.surface }]}
          // Inject viewport BEFORE content loads to ensure proper sizing
          injectedJavaScriptBeforeContentLoaded={`
            (function() {
              // Set viewport early before game scripts run
              var meta = document.querySelector('meta[name="viewport"]');
              if (!meta) {
                meta = document.createElement('meta');
                meta.name = 'viewport';
                document.head.appendChild(meta);
              }
              meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover';

              // Set base styles early
              var style = document.createElement('style');
              style.textContent = 'html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #0D1321; }';
              document.head.appendChild(style);
            })();
            true;
          `}
          injectedJavaScript={injectedJavaScript}
          onMessage={handleMessage}
          onLoadStart={() => {
            console.log('[WebView] Load started');
            setIsLoading(true);
          }}
          onLoadEnd={() => {
            console.log('[WebView] Load ended');
            setIsLoading(false);
          }}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('[WebView] Error:', nativeEvent.description);
            onError?.(`WebView error: ${nativeEvent.description}`);
          }}
          onHttpError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.error('[WebView] HTTP Error:', nativeEvent.statusCode, nativeEvent.description);
          }}
          // Performance optimizations
          javaScriptEnabled={true}
          domStorageEnabled={true}
          startInLoadingState={false}
          // IMPORTANT: scalesPageToFit causes games to render smaller than fullscreen
          scalesPageToFit={false}
          // Disable scrolling (handled by game)
          scrollEnabled={false}
          bounces={false}
          // Ensure WebView fills container
          contentMode="mobile"
          automaticallyAdjustContentInsets={false}
          // Security
          allowsInlineMediaPlayback={true}
          mediaPlaybackRequiresUserAction={false}
          // Touch handling
          allowsBackForwardNavigationGestures={false}
          originWhitelist={['*']}
        />

        {/* Loading overlay */}
        {isLoading && (
          <View style={[styles.loadingOverlay, { backgroundColor: colors.surface }]}>
            <ActivityIndicator size="large" color={colors.accent.primary} />
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
