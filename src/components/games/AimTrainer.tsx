import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { Button } from '../Button';
import { useHaptics } from '../../hooks/useHaptics';

interface AimTrainerProps {
  isPlaying: boolean;
  onStart: () => void;
  onEnd: (score: number, reason: string) => void;
  onScoreUpdate: (score: number) => void;
  duration?: number;
}

type GameState = 'idle' | 'playing' | 'ended';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GAME_AREA_WIDTH = SCREEN_WIDTH - 80;
const GAME_AREA_HEIGHT = 350;
const TARGET_SIZE = 60;
const TARGET_SHRINK_DURATION = 2000; // Time before target shrinks

interface Target {
  id: number;
  x: number;
  y: number;
  size: number;
  createdAt: number;
}

export function AimTrainerGame({
  isPlaying,
  onStart,
  onEnd,
  onScoreUpdate,
  duration = 30,
}: AimTrainerProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  // Game state
  const [gameState, setGameState] = useState<GameState>('idle');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(duration);
  const [targets, setTargets] = useState<Target[]>([]);
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);

  // Refs
  const gameTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const targetTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const targetId = useRef(0);

  // Animation values
  const targetScale = useSharedValue(0);

  // Generate random position for target
  const getRandomPosition = useCallback(() => {
    const padding = TARGET_SIZE / 2;
    return {
      x: padding + Math.random() * (GAME_AREA_WIDTH - TARGET_SIZE - padding),
      y: padding + Math.random() * (GAME_AREA_HEIGHT - TARGET_SIZE - padding),
    };
  }, []);

  // Spawn new target
  const spawnTarget = useCallback(() => {
    const pos = getRandomPosition();
    const newTarget: Target = {
      id: targetId.current++,
      ...pos,
      size: TARGET_SIZE,
      createdAt: Date.now(),
    };

    setTargets((prev) => [...prev.slice(-2), newTarget]); // Keep max 3 targets

    // Animate target in
    targetScale.value = 0;
    targetScale.value = withSpring(1, { damping: 10, stiffness: 200 });
  }, [getRandomPosition]);

  // Handle target hit
  const handleTargetHit = useCallback((targetId: number) => {
    haptics.lightTap();
    setHits((prev) => prev + 1);

    // Remove target
    setTargets((prev) => prev.filter((t) => t.id !== targetId));

    // Calculate points (faster = more points)
    const target = targets.find((t) => t.id === targetId);
    if (target) {
      const reactionTime = Date.now() - target.createdAt;
      let points = 0;
      if (reactionTime < 300) points = 100;
      else if (reactionTime < 500) points = 80;
      else if (reactionTime < 800) points = 60;
      else if (reactionTime < 1200) points = 40;
      else points = 20;

      const newScore = score + points;
      setScore(newScore);
      onScoreUpdate(newScore);
    }

    // Spawn new target
    spawnTarget();
  }, [targets, score, onScoreUpdate, haptics, spawnTarget]);

  // Handle miss (tap outside targets)
  const handleMiss = useCallback(() => {
    haptics.warning();
    setMisses((prev) => prev + 1);

    // Penalty
    const newScore = Math.max(0, score - 10);
    setScore(newScore);
    onScoreUpdate(newScore);
  }, [score, onScoreUpdate, haptics]);

  // Reset game
  const resetGame = useCallback(() => {
    setGameState('idle');
    setScore(0);
    setTimeLeft(duration);
    setTargets([]);
    setHits(0);
    setMisses(0);
    targetId.current = 0;

    if (gameTimer.current) clearInterval(gameTimer.current);
    if (targetTimer.current) clearInterval(targetTimer.current);
  }, [duration]);

  // Start game
  const startGame = useCallback(() => {
    onStart();
    resetGame();
    setGameState('playing');
    setTimeLeft(duration);

    // Spawn first target
    setTimeout(spawnTarget, 500);

    // Start timer
    gameTimer.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setGameState('ended');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    // Remove old targets periodically
    targetTimer.current = setInterval(() => {
      setTargets((prev) => {
        const now = Date.now();
        const active = prev.filter((t) => now - t.createdAt < TARGET_SHRINK_DURATION);
        const expired = prev.length - active.length;

        if (expired > 0) {
          // Missed targets
          setMisses((m) => m + expired);
        }

        return active;
      });
    }, 100);
  }, [duration, onStart, resetGame, spawnTarget]);

  // Game end effect
  useEffect(() => {
    if (gameState === 'ended' && isPlaying) {
      if (gameTimer.current) clearInterval(gameTimer.current);
      if (targetTimer.current) clearInterval(targetTimer.current);
      haptics.gameWin();
      onEnd(score, 'timeout');
    }
  }, [gameState, isPlaying, score, onEnd, haptics]);

  // Reset when not playing
  useEffect(() => {
    if (!isPlaying && gameState !== 'idle') {
      resetGame();
    }
  }, [isPlaying, gameState, resetGame]);

  // Cleanup
  useEffect(() => {
    return () => {
      if (gameTimer.current) clearInterval(gameTimer.current);
      if (targetTimer.current) clearInterval(targetTimer.current);
    };
  }, []);

  // Target animated style
  const targetAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: targetScale.value }],
  }));

  // Calculate accuracy
  const totalAttempts = hits + misses;
  const accuracy = totalAttempts > 0 ? Math.round((hits / totalAttempts) * 100) : 0;

  // Render idle state
  if (!isPlaying && gameState === 'idle') {
    return (
      <View style={styles.container}>
        <View style={styles.idleContent}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Aim Trainer
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Hit as many targets as possible!
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Faster hits = more points. Missing costs points.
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
    <View style={styles.container}>
      {/* Timer and Score */}
      <View style={styles.timerContainer}>
        <Text style={[styles.timer, { color: colors.textPrimary }]}>
          {timeLeft}s
        </Text>
        <View style={styles.statsRow}>
          <Text style={[styles.scoreText, { color: colors.accent.primary }]}>
            {score} pts
          </Text>
          <Text style={[styles.accuracyText, { color: colors.textSecondary }]}>
            {accuracy}% acc
          </Text>
        </View>
      </View>

      {/* Game area */}
      <Pressable
        style={[styles.gameArea, { backgroundColor: colors.background }]}
        onPress={handleMiss}
      >
        {/* Targets */}
        {targets.map((target) => (
          <Animated.View
            key={target.id}
            style={[
              styles.target,
              {
                left: target.x,
                top: target.y,
                width: target.size,
                height: target.size,
                borderRadius: target.size / 2,
              },
              targetAnimatedStyle,
            ]}
          >
            <Pressable
              style={[
                styles.targetInner,
                { backgroundColor: colors.accent.primary },
              ]}
              onPress={(e) => {
                e.stopPropagation();
                handleTargetHit(target.id);
              }}
            >
              <View
                style={[
                  styles.targetCenter,
                  { backgroundColor: colors.accent.reward },
                ]}
              />
            </Pressable>
          </Animated.View>
        ))}
      </Pressable>

      {/* Stats footer */}
      <View style={styles.footer}>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.accent.success }]}>
            {hits}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Hits
          </Text>
        </View>
        <View style={styles.statItem}>
          <Text style={[styles.statValue, { color: colors.accent.error }]}>
            {misses}
          </Text>
          <Text style={[styles.statLabel, { color: colors.textSecondary }]}>
            Misses
          </Text>
        </View>
      </View>
    </View>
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
  statsRow: {
    alignItems: 'flex-end',
  },
  scoreText: {
    ...typography.h2,
  },
  accuracyText: {
    ...typography.caption,
  },
  gameArea: {
    height: GAME_AREA_HEIGHT,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  target: {
    position: 'absolute',
  },
  targetInner: {
    width: '100%',
    height: '100%',
    borderRadius: TARGET_SIZE / 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  targetCenter: {
    width: 20,
    height: 20,
    borderRadius: 10,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xxl,
    marginTop: spacing.lg,
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    ...typography.h2,
  },
  statLabel: {
    ...typography.caption,
  },
});
