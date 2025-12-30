import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { Button } from '../Button';
import { useHaptics } from '../../hooks/useHaptics';

interface ReactionTapGameProps {
  isPlaying: boolean;
  onStart: () => void;
  onEnd: (score: number, reason: string) => void;
  onScoreUpdate: (score: number) => void;
  duration?: number; // in seconds
}

type GameState = 'idle' | 'waiting' | 'ready' | 'tapped' | 'ended';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const TARGET_SIZE = 80;

export function ReactionTapGame({
  isPlaying,
  onStart,
  onEnd,
  onScoreUpdate,
  duration = 30,
}: ReactionTapGameProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  // Game state
  const [gameState, setGameState] = useState<GameState>('idle');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(duration);
  const [reactionTime, setReactionTime] = useState<number | null>(null);
  const [targetPosition, setTargetPosition] = useState({ x: 0, y: 0 });

  // Refs
  const targetAppearTime = useRef<number>(0);
  const gameTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const waitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animation values
  const targetScale = useSharedValue(0);
  const targetOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);

  // Reset game
  const resetGame = useCallback(() => {
    setGameState('idle');
    setScore(0);
    setTimeLeft(duration);
    setReactionTime(null);
    targetScale.value = 0;
    targetOpacity.value = 0;

    if (gameTimer.current) clearInterval(gameTimer.current);
    if (waitTimer.current) clearTimeout(waitTimer.current);
  }, [duration]);

  // Generate random position for target
  const getRandomPosition = useCallback(() => {
    const padding = 60;
    const maxX = SCREEN_WIDTH - TARGET_SIZE - padding * 2 - 40; // Account for margins
    const maxY = 300 - TARGET_SIZE - padding;

    return {
      x: padding + Math.random() * maxX,
      y: padding + Math.random() * maxY,
    };
  }, []);

  // Show target
  const showTarget = useCallback(() => {
    const pos = getRandomPosition();
    setTargetPosition(pos);
    setGameState('ready');
    targetAppearTime.current = Date.now();

    targetScale.value = withSpring(1, { damping: 10, stiffness: 200 });
    targetOpacity.value = withTiming(1, { duration: 100 });

    // Pulse animation
    pulseScale.value = withSequence(
      withTiming(1.1, { duration: 150 }),
      withSpring(1, { damping: 15 })
    );
  }, [getRandomPosition]);

  // Hide target and schedule next
  const hideAndScheduleNext = useCallback(() => {
    targetScale.value = withTiming(0, { duration: 100 });
    targetOpacity.value = withTiming(0, { duration: 100 });
    setGameState('waiting');

    // Random delay before next target (1-3 seconds)
    const delay = 1000 + Math.random() * 2000;
    waitTimer.current = setTimeout(showTarget, delay);
  }, [showTarget]);

  // Handle tap on target
  const handleTargetTap = useCallback(() => {
    if (gameState !== 'ready') return;

    const reaction = Date.now() - targetAppearTime.current;
    setReactionTime(reaction);
    setGameState('tapped');

    // Calculate points based on reaction time
    // Faster = more points, max 100 points for < 200ms
    let points = 0;
    if (reaction < 200) points = 100;
    else if (reaction < 300) points = 80;
    else if (reaction < 400) points = 60;
    else if (reaction < 500) points = 40;
    else if (reaction < 700) points = 20;
    else points = 10;

    const newScore = score + points;
    setScore(newScore);
    onScoreUpdate(newScore);
    haptics.lightTap();

    // Brief feedback then hide
    setTimeout(hideAndScheduleNext, 200);
  }, [gameState, score, onScoreUpdate, haptics, hideAndScheduleNext]);

  // Handle miss (tapped outside)
  const handleMiss = useCallback(() => {
    if (gameState === 'ready') {
      // Penalize for missing
      haptics.warning();
    }
  }, [gameState, haptics]);

  // Start game
  const startGame = useCallback(() => {
    onStart();
    resetGame();
    setGameState('waiting');
    setTimeLeft(duration);

    // Start game timer
    gameTimer.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Game over
          if (gameTimer.current) clearInterval(gameTimer.current);
          if (waitTimer.current) clearTimeout(waitTimer.current);
          setGameState('ended');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Initial delay before first target
    const initialDelay = 1000 + Math.random() * 1000;
    waitTimer.current = setTimeout(showTarget, initialDelay);
  }, [duration, onStart, resetGame, showTarget]);

  // Effect: Handle game end
  useEffect(() => {
    if (gameState === 'ended' && isPlaying) {
      haptics.gameWin();
      onEnd(score, 'timeout');
    }
  }, [gameState, isPlaying, score, onEnd, haptics]);

  // Effect: Reset when not playing
  useEffect(() => {
    if (!isPlaying && gameState !== 'idle') {
      resetGame();
    }
  }, [isPlaying, gameState, resetGame]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (gameTimer.current) clearInterval(gameTimer.current);
      if (waitTimer.current) clearTimeout(waitTimer.current);
    };
  }, []);

  // Animated styles
  const targetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: targetScale.value * pulseScale.value },
    ],
    opacity: targetOpacity.value,
  }));

  // Render idle state
  if (!isPlaying && gameState === 'idle') {
    return (
      <View style={styles.container}>
        <View style={styles.idleContent}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Reaction Tap
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Tap the targets as quickly as possible!
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Faster reactions = more points
          </Text>
          <View style={styles.startButton}>
            <Button onPress={startGame} variant="primary" size="large">
              Start Game
            </Button>
          </View>
        </View>
      </View>
    );
  }

  // Render game
  return (
    <Pressable style={styles.container} onPress={handleMiss}>
      {/* Timer */}
      <View style={styles.timerContainer}>
        <Text style={[styles.timer, { color: colors.textPrimary }]}>
          {timeLeft}s
        </Text>
        <Text style={[styles.scoreText, { color: colors.accent.primary }]}>
          {score} pts
        </Text>
      </View>

      {/* Game area */}
      <View style={styles.gameArea}>
        {gameState === 'waiting' && (
          <Text style={[styles.waitText, { color: colors.textTertiary }]}>
            Wait for it...
          </Text>
        )}

        {/* Target */}
        {(gameState === 'ready' || gameState === 'tapped') && (
          <Animated.View
            style={[
              styles.target,
              {
                left: targetPosition.x,
                top: targetPosition.y,
                backgroundColor: gameState === 'tapped'
                  ? colors.accent.success
                  : colors.accent.primary,
              },
              targetAnimatedStyle,
            ]}
          >
            <Pressable
              style={styles.targetTouchable}
              onPress={handleTargetTap}
            />
          </Animated.View>
        )}

        {/* Reaction time feedback */}
        {reactionTime !== null && gameState === 'tapped' && (
          <View style={styles.feedbackContainer}>
            <Text style={[styles.reactionTime, { color: colors.textPrimary }]}>
              {reactionTime}ms
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  idleContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  title: {
    ...typography.h1,
    marginBottom: spacing.md,
  },
  instructions: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  startButton: {
    marginTop: spacing.xl,
    width: '80%',
  },
  timerContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  timer: {
    ...typography.scoreMedium,
  },
  scoreText: {
    ...typography.h2,
  },
  gameArea: {
    flex: 1,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  waitText: {
    ...typography.h2,
  },
  target: {
    position: 'absolute',
    width: TARGET_SIZE,
    height: TARGET_SIZE,
    borderRadius: TARGET_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  targetTouchable: {
    width: '100%',
    height: '100%',
  },
  feedbackContainer: {
    position: 'absolute',
    bottom: 60,
  },
  reactionTime: {
    ...typography.h3,
  },
});
