/**
 * GameShell - Universal Game Wrapper
 *
 * Provides consistent UI shell around all games:
 * - Score display
 * - Pause overlay
 * - Game over overlay
 * - Haptic feedback integration
 */

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { GameComponentProps, GameModule, GameRef } from '../types';
import { haptics } from '../native/utils/gameEffects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface GameShellProps {
  game: GameModule;
  onGameOver: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
  muted?: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
  showScore?: boolean;
  showPauseButton?: boolean;
}

export interface GameShellRef {
  pause: () => void;
  resume: () => void;
  restart: () => void;
}

const GameShell = forwardRef<GameShellRef, GameShellProps>(
  (
    {
      game,
      onGameOver,
      onScoreUpdate,
      muted = false,
      reducedMotion = false,
      paused: externalPaused = false,
      showScore = true,
      showPauseButton = false,
    },
    ref
  ) => {
    const [score, setScore] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [isGameOver, setIsGameOver] = useState(false);
    const [finalScore, setFinalScore] = useState(0);
    const [gameKey, setGameKey] = useState(0);

    const gameRef = useRef<GameRef>(null);
    const scoreAnim = useRef(new Animated.Value(1)).current;

    // Combine external and internal pause state
    const effectivePaused = externalPaused || isPaused;

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      pause: () => {
        setIsPaused(true);
        gameRef.current?.pause?.();
      },
      resume: () => {
        setIsPaused(false);
        gameRef.current?.resume?.();
      },
      restart: () => {
        setIsGameOver(false);
        setIsPaused(false);
        setScore(0);
        setFinalScore(0);
        setGameKey((k) => k + 1);
      },
    }));

    // Handle score updates
    const handleScoreUpdate = useCallback(
      (newScore: number) => {
        setScore(newScore);
        onScoreUpdate?.(newScore);

        // Animate score pop
        if (!reducedMotion) {
          Animated.sequence([
            Animated.timing(scoreAnim, {
              toValue: 1.3,
              duration: 100,
              useNativeDriver: true,
            }),
            Animated.timing(scoreAnim, {
              toValue: 1,
              duration: 100,
              useNativeDriver: true,
            }),
          ]).start();
        }
      },
      [onScoreUpdate, scoreAnim, reducedMotion]
    );

    // Handle game over
    const handleGameOver = useCallback(
      (finalScore: number) => {
        if (!muted) {
          haptics.medium();
        }
        setIsGameOver(true);
        setFinalScore(finalScore);
        onGameOver(finalScore);
      },
      [onGameOver, muted]
    );

    // Toggle pause
    const togglePause = useCallback(() => {
      if (!muted) {
        haptics.light();
      }
      if (isPaused) {
        setIsPaused(false);
        gameRef.current?.resume?.();
      } else {
        setIsPaused(true);
        gameRef.current?.pause?.();
      }
    }, [isPaused, muted]);

    // Restart game
    const handleRestart = useCallback(() => {
      if (!muted) {
        haptics.medium();
      }
      setIsGameOver(false);
      setIsPaused(false);
      setScore(0);
      setFinalScore(0);
      setGameKey((k) => k + 1);
    }, [muted]);

    // Get the game component
    const GameComponent = game.component;

    return (
      <View style={styles.container}>
        {/* The actual game */}
        <GameComponent
          key={gameKey}
          onGameOver={handleGameOver}
          onScoreUpdate={handleScoreUpdate}
          muted={muted}
          reducedMotion={reducedMotion}
          paused={effectivePaused}
        />

        {/* Score overlay (optional) */}
        {showScore && !isGameOver && (
          <View style={styles.scoreOverlay} pointerEvents="none">
            <Animated.Text
              style={[
                styles.scoreText,
                { transform: [{ scale: scoreAnim }] },
              ]}
            >
              {score}
            </Animated.Text>
          </View>
        )}

        {/* Pause button (optional) */}
        {showPauseButton && !isGameOver && (
          <TouchableOpacity
            style={styles.pauseButton}
            onPress={togglePause}
            hitSlop={{ top: 20, bottom: 20, left: 20, right: 20 }}
          >
            <View style={styles.pauseIcon}>
              {isPaused ? (
                <View style={styles.playTriangle} />
              ) : (
                <>
                  <View style={styles.pauseBar} />
                  <View style={styles.pauseBar} />
                </>
              )}
            </View>
          </TouchableOpacity>
        )}

        {/* Pause overlay */}
        {isPaused && !isGameOver && (
          <View style={styles.overlay}>
            <LinearGradient
              colors={['rgba(0,0,0,0.6)', 'rgba(0,0,0,0.8)']}
              style={StyleSheet.absoluteFill}
            />
            <Text style={styles.pauseTitle}>PAUSED</Text>
            <TouchableOpacity
              style={styles.overlayButton}
              onPress={togglePause}
            >
              <Text style={styles.overlayButtonText}>RESUME</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.overlayButton, styles.overlayButtonSecondary]}
              onPress={handleRestart}
            >
              <Text style={styles.overlayButtonTextSecondary}>RESTART</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D1321',
  },
  scoreOverlay: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 48,
    fontWeight: '700',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  pauseButton: {
    position: 'absolute',
    top: 60,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 4,
  },
  pauseBar: {
    width: 4,
    height: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },
  playTriangle: {
    width: 0,
    height: 0,
    marginLeft: 4,
    borderLeftWidth: 12,
    borderTopWidth: 8,
    borderBottomWidth: 8,
    borderLeftColor: '#FFFFFF',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  pauseTitle: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 32,
    letterSpacing: 4,
  },
  overlayButton: {
    paddingHorizontal: 32,
    paddingVertical: 16,
    backgroundColor: '#14B8A6',
    borderRadius: 30,
    marginBottom: 16,
    minWidth: 160,
    alignItems: 'center',
  },
  overlayButtonSecondary: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  overlayButtonText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  overlayButtonTextSecondary: {
    fontSize: 16,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
  },
});

export default GameShell;
