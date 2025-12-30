import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withRepeat,
  Easing,
  cancelAnimation,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { Button } from '../Button';
import { useHaptics } from '../../hooks/useHaptics';

interface OneTapDodgeProps {
  isPlaying: boolean;
  onStart: () => void;
  onEnd: (score: number, reason: string) => void;
  onScoreUpdate: (score: number) => void;
  duration?: number;
}

type GameState = 'idle' | 'playing' | 'ended';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PLAYER_SIZE = 50;
const OBSTACLE_WIDTH = 40;
const OBSTACLE_GAP = 150; // Gap for player to pass through
const GAME_AREA_HEIGHT = 400;

interface Obstacle {
  id: number;
  gapY: number; // Y position of gap center
  x: number;
  passed: boolean;
}

export function OneTapDodgeGame({
  isPlaying,
  onStart,
  onEnd,
  onScoreUpdate,
  duration = 45,
}: OneTapDodgeProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  // Game state
  const [gameState, setGameState] = useState<GameState>('idle');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(duration);
  const [playerY, setPlayerY] = useState(GAME_AREA_HEIGHT / 2);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);

  // Refs
  const gameLoop = useRef<ReturnType<typeof setInterval> | null>(null);
  const gameTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const obstacleId = useRef(0);
  const speed = useRef(3);

  // Animation values
  const playerScale = useSharedValue(1);

  // Reset game
  const resetGame = useCallback(() => {
    setGameState('idle');
    setScore(0);
    setTimeLeft(duration);
    setPlayerY(GAME_AREA_HEIGHT / 2);
    setObstacles([]);
    speed.current = 3;
    obstacleId.current = 0;

    if (gameLoop.current) clearInterval(gameLoop.current);
    if (gameTimer.current) clearInterval(gameTimer.current);
  }, [duration]);

  // Handle tap to move up
  const handleTap = useCallback(() => {
    if (gameState !== 'playing') return;

    haptics.lightTap();
    setPlayerY((prev) => Math.max(PLAYER_SIZE / 2, prev - 60));

    // Player jump animation
    playerScale.value = withTiming(1.1, { duration: 50 }, () => {
      playerScale.value = withTiming(1, { duration: 100 });
    });
  }, [gameState, haptics]);

  // Check collision
  const checkCollision = useCallback((pY: number, obs: Obstacle[]): boolean => {
    const playerLeft = 50;
    const playerRight = 50 + PLAYER_SIZE;
    const playerTop = pY - PLAYER_SIZE / 2;
    const playerBottom = pY + PLAYER_SIZE / 2;

    for (const obstacle of obs) {
      const obsLeft = obstacle.x;
      const obsRight = obstacle.x + OBSTACLE_WIDTH;
      const gapTop = obstacle.gapY - OBSTACLE_GAP / 2;
      const gapBottom = obstacle.gapY + OBSTACLE_GAP / 2;

      // Check if player overlaps with obstacle X
      if (playerRight > obsLeft && playerLeft < obsRight) {
        // Check if player is NOT in the gap
        if (playerTop < gapTop || playerBottom > gapBottom) {
          return true;
        }
      }
    }
    return false;
  }, []);

  // Game loop
  useEffect(() => {
    if (gameState !== 'playing') return;

    gameLoop.current = setInterval(() => {
      // Apply gravity
      setPlayerY((prev) => {
        const newY = Math.min(GAME_AREA_HEIGHT - PLAYER_SIZE / 2, prev + 2);
        return newY;
      });

      // Move obstacles
      setObstacles((prev) => {
        const updated = prev
          .map((obs) => ({
            ...obs,
            x: obs.x - speed.current,
          }))
          .filter((obs) => obs.x > -OBSTACLE_WIDTH);

        // Check for passed obstacles
        updated.forEach((obs) => {
          if (!obs.passed && obs.x + OBSTACLE_WIDTH < 50) {
            obs.passed = true;
            setScore((s) => {
              const newScore = s + 10;
              onScoreUpdate(newScore);
              return newScore;
            });
          }
        });

        return updated;
      });

      // Spawn new obstacle
      setObstacles((prev) => {
        const lastObs = prev[prev.length - 1];
        if (!lastObs || lastObs.x < SCREEN_WIDTH - 200) {
          const newObs: Obstacle = {
            id: obstacleId.current++,
            gapY: 80 + Math.random() * (GAME_AREA_HEIGHT - 160),
            x: SCREEN_WIDTH,
            passed: false,
          };
          return [...prev, newObs];
        }
        return prev;
      });
    }, 16);

    return () => {
      if (gameLoop.current) clearInterval(gameLoop.current);
    };
  }, [gameState, onScoreUpdate]);

  // Collision detection
  useEffect(() => {
    if (gameState !== 'playing') return;

    if (checkCollision(playerY, obstacles)) {
      haptics.gameLose();
      setGameState('ended');
      onEnd(score, 'collision');
    }
  }, [playerY, obstacles, gameState, checkCollision, score, onEnd, haptics]);

  // Timer
  useEffect(() => {
    if (gameState !== 'playing') return;

    gameTimer.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setGameState('ended');
          haptics.gameWin();
          onEnd(score, 'timeout');
          return 0;
        }
        // Increase speed over time
        if (prev % 10 === 0) {
          speed.current = Math.min(speed.current + 0.5, 8);
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (gameTimer.current) clearInterval(gameTimer.current);
    };
  }, [gameState, score, onEnd, haptics]);

  // Start game
  const startGame = useCallback(() => {
    onStart();
    resetGame();
    setGameState('playing');
    setTimeLeft(duration);
  }, [duration, onStart, resetGame]);

  // Reset when not playing
  useEffect(() => {
    if (!isPlaying && gameState !== 'idle') {
      resetGame();
    }
  }, [isPlaying, gameState, resetGame]);

  // Player animated style
  const playerAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: playerScale.value }],
  }));

  // Render idle state
  if (!isPlaying && gameState === 'idle') {
    return (
      <View style={styles.container}>
        <View style={styles.idleContent}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            One-Tap Dodge
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Tap to fly up and dodge obstacles!
          </Text>
          <Text style={[styles.instructions, { color: colors.textSecondary }]}>
            Pass through gaps to score points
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
    <Pressable style={styles.container} onPress={handleTap}>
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
      <View style={[styles.gameArea, { backgroundColor: colors.background }]}>
        {/* Player */}
        <Animated.View
          style={[
            styles.player,
            {
              backgroundColor: colors.accent.primary,
              top: playerY - PLAYER_SIZE / 2,
            },
            playerAnimatedStyle,
          ]}
        />

        {/* Obstacles */}
        {obstacles.map((obs) => (
          <React.Fragment key={obs.id}>
            {/* Top obstacle */}
            <View
              style={[
                styles.obstacle,
                {
                  backgroundColor: colors.textTertiary,
                  left: obs.x,
                  top: 0,
                  height: obs.gapY - OBSTACLE_GAP / 2,
                },
              ]}
            />
            {/* Bottom obstacle */}
            <View
              style={[
                styles.obstacle,
                {
                  backgroundColor: colors.textTertiary,
                  left: obs.x,
                  top: obs.gapY + OBSTACLE_GAP / 2,
                  height: GAME_AREA_HEIGHT - (obs.gapY + OBSTACLE_GAP / 2),
                },
              ]}
            />
          </React.Fragment>
        ))}
      </View>

      <Text style={[styles.tapHint, { color: colors.textTertiary }]}>
        Tap to fly up
      </Text>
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
    height: GAME_AREA_HEIGHT,
    marginHorizontal: spacing.md,
    marginTop: spacing.md,
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  player: {
    position: 'absolute',
    left: 50,
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    borderRadius: PLAYER_SIZE / 2,
  },
  obstacle: {
    position: 'absolute',
    width: OBSTACLE_WIDTH,
    borderRadius: borderRadius.sm,
  },
  tapHint: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.md,
  },
});
