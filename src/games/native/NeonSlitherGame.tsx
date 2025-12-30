/**
 * Neon Slither Game - Optimized
 *
 * Glowing snake with smooth trail, haptics, and floating points
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptics } from './utils/gameEffects';
import FloatingPoints from './components/FloatingPoints';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const INITIAL_LENGTH = 20;
const SEGMENT_SPACING = 6;
const HEAD_SIZE = 24;
const ORB_COUNT = 35;
const PLAYER_SPEED = 3.5;

type Position = { x: number; y: number };
type Orb = Position & { color: string; size: number; id: number };
type FloatingPoint = { id: number; points: number; x: number; y: number; color: string };

const NEON_COLORS = [
  '#FF00FF', // Magenta
  '#00FFFF', // Cyan
  '#FF6B6B', // Coral
  '#4ECDC4', // Teal
  '#FFE66D', // Yellow
  '#A855F7', // Purple
  '#22D3EE', // Sky
  '#FB7185', // Rose
  '#00FF88', // Neon Green
];

const SNAKE_COLORS = ['#FF00FF', '#FF44FF', '#FF88FF', '#FFAAFF'];

interface NeonSlitherGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Optimized glowing orb with memo
const GlowingOrb = React.memo(({ x, y, color, size }: { x: number; y: number; color: string; size: number }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const delay = Math.random() * 800;
    const timer = setTimeout(() => {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.4, duration: 350 + Math.random() * 200, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 350 + Math.random() * 200, useNativeDriver: true }),
        ])
      ).start();
    }, delay);
    return () => clearTimeout(timer);
  }, [pulseAnim]);

  return (
    <Animated.View
      style={[
        styles.orb,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          shadowColor: color,
          transform: [{ scale: pulseAnim }],
        },
      ]}
    />
  );
});

// Snake segment with gradient effect
const SnakeSegment = React.memo(({
  x,
  y,
  index,
  total,
  isHead = false,
}: {
  x: number;
  y: number;
  index: number;
  total: number;
  isHead?: boolean;
}) => {
  const progress = index / Math.max(1, total);
  const size = isHead ? HEAD_SIZE : HEAD_SIZE - 2 - (progress * 10);
  const opacity = 1 - progress * 0.6;

  // Color gradient from head to tail
  const colorIndex = Math.min(SNAKE_COLORS.length - 1, Math.floor(progress * SNAKE_COLORS.length));
  const color = SNAKE_COLORS[colorIndex];

  return (
    <View
      style={[
        styles.segment,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          shadowColor: color,
          opacity,
        },
        isHead && styles.headSegment,
      ]}
    >
      {isHead && (
        <>
          <View style={[styles.eye, styles.leftEye]} />
          <View style={[styles.eye, styles.rightEye]} />
        </>
      )}
    </View>
  );
});

const NeonSlitherGame: React.FC<NeonSlitherGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [snake, setSnake] = useState<Position[]>([]);
  const [orbs, setOrbs] = useState<Orb[]>([]);
  const [score, setScore] = useState(0);
  const [snakeLength, setSnakeLength] = useState(INITIAL_LENGTH);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const targetRef = useRef<Position>({ x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 });
  const snakeRef = useRef<Position[]>([]);
  const orbsRef = useRef<Orb[]>([]);
  const lengthRef = useRef(INITIAL_LENGTH);
  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const idCounter = useRef(0);
  const scoreRef = useRef(0);

  const addFloatingPoint = useCallback((points: number, x: number, y: number, color: string) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y, color }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const generateOrbs = useCallback((): Orb[] => {
    const newOrbs: Orb[] = [];
    for (let i = 0; i < ORB_COUNT; i++) {
      newOrbs.push({
        id: idCounter.current++,
        x: Math.random() * (SCREEN_WIDTH - 50) + 25,
        y: Math.random() * (SCREEN_HEIGHT - 50) + 25,
        color: NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)],
        size: 10 + Math.random() * 10,
      });
    }
    return newOrbs;
  }, []);

  const initializeSnake = useCallback((): Position[] => {
    const positions: Position[] = [];
    const centerX = SCREEN_WIDTH / 2;
    const centerY = SCREEN_HEIGHT / 2;
    for (let i = 0; i < INITIAL_LENGTH; i++) {
      positions.push({ x: centerX - i * SEGMENT_SPACING, y: centerY });
    }
    return positions;
  }, []);

  const resetGame = useCallback(() => {
    haptics.medium();
    const initialSnake = initializeSnake();
    const initialOrbs = generateOrbs();

    setSnake(initialSnake);
    setOrbs(initialOrbs);
    setScore(0);
    scoreRef.current = 0;
    setSnakeLength(INITIAL_LENGTH);
    setGameOver(false);
    setGameStarted(true);
    setFloatingPoints([]);

    snakeRef.current = initialSnake;
    orbsRef.current = initialOrbs;
    lengthRef.current = INITIAL_LENGTH;
    targetRef.current = { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 };
  }, [initializeSnake, generateOrbs]);

  const gameLoop = useCallback(() => {
    const positions = snakeRef.current;
    if (positions.length === 0) return;

    const head = positions[0];
    const target = targetRef.current;

    // Smooth movement
    const dx = target.x - head.x;
    const dy = target.y - head.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    let newHeadX = head.x;
    let newHeadY = head.y;

    if (distance > 8) {
      newHeadX = head.x + (dx / distance) * PLAYER_SPEED;
      newHeadY = head.y + (dy / distance) * PLAYER_SPEED;
    }

    // Wall collision
    const margin = HEAD_SIZE / 2;
    if (newHeadX < margin || newHeadX > SCREEN_WIDTH - margin ||
        newHeadY < margin || newHeadY > SCREEN_HEIGHT - margin) {
      haptics.error();
      setGameOver(true);
      setGameStarted(false);
      onGameOver?.(scoreRef.current);
      return;
    }

    // Update snake positions with smooth following
    const newPositions = [{ x: newHeadX, y: newHeadY }];

    for (let i = 0; i < lengthRef.current - 1 && i < positions.length; i++) {
      const prev = newPositions[i];
      const curr = positions[i];

      const segDx = prev.x - curr.x;
      const segDy = prev.y - curr.y;
      const segDist = Math.sqrt(segDx * segDx + segDy * segDy);

      if (segDist > SEGMENT_SPACING) {
        newPositions.push({
          x: prev.x - (segDx / segDist) * SEGMENT_SPACING,
          y: prev.y - (segDy / segDist) * SEGMENT_SPACING,
        });
      } else {
        newPositions.push(curr);
      }
    }

    while (newPositions.length < lengthRef.current) {
      const last = newPositions[newPositions.length - 1];
      newPositions.push({ ...last });
    }

    snakeRef.current = newPositions;

    // Check orb collision
    let pointsGained = 0;
    const remainingOrbs: Orb[] = [];

    for (const orb of orbsRef.current) {
      const orbDx = newHeadX - orb.x;
      const orbDy = newHeadY - orb.y;
      const orbDist = Math.sqrt(orbDx * orbDx + orbDy * orbDy);

      if (orbDist < (HEAD_SIZE + orb.size) / 2) {
        const pts = Math.floor(orb.size);
        pointsGained += pts;
        lengthRef.current += 1;
        addFloatingPoint(pts, orb.x, orb.y, orb.color);
        haptics.light();
      } else {
        remainingOrbs.push(orb);
      }
    }

    // Spawn new orbs
    while (remainingOrbs.length < ORB_COUNT) {
      remainingOrbs.push({
        id: idCounter.current++,
        x: Math.random() * (SCREEN_WIDTH - 50) + 25,
        y: Math.random() * (SCREEN_HEIGHT - 50) + 25,
        color: NEON_COLORS[Math.floor(Math.random() * NEON_COLORS.length)],
        size: 10 + Math.random() * 10,
      });
    }
    orbsRef.current = remainingOrbs;

    // Update state
    if (pointsGained > 0) {
      const newScore = scoreRef.current + pointsGained;
      scoreRef.current = newScore;
      setScore(newScore);
      onScoreUpdate?.(newScore);
    }
    setSnake([...newPositions]);
    setSnakeLength(lengthRef.current);
    setOrbs([...remainingOrbs]);
  }, [onScoreUpdate, onGameOver, addFloatingPoint]);

  // Game loop using requestAnimationFrame for smooth updates
  useEffect(() => {
    if (gameStarted && !gameOver) {
      let animationId: number;
      let lastTime = 0;

      const tick = (currentTime: number) => {
        if (!lastTime) lastTime = currentTime;
        if (currentTime - lastTime >= 16) {
          gameLoop();
          lastTime = currentTime;
        }
        animationId = requestAnimationFrame(tick);
      };

      animationId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(animationId);
    }
  }, [gameStarted, gameOver, gameLoop]);

  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (evt) => {
        targetRef.current = {
          x: evt.nativeEvent.pageX,
          y: evt.nativeEvent.pageY,
        };
      },
      onPanResponderMove: (evt) => {
        targetRef.current = {
          x: evt.nativeEvent.pageX,
          y: evt.nativeEvent.pageY,
        };
      },
    }),
  []);

  // Ambient glow spots - memoized for performance
  const ambientGlows = useMemo(() => (
    <>
      <View style={[styles.ambientGlow, { left: '15%', top: '25%', backgroundColor: 'rgba(168, 85, 247, 0.08)' }]} />
      <View style={[styles.ambientGlow, { right: '15%', bottom: '25%', backgroundColor: 'rgba(236, 72, 153, 0.08)' }]} />
      <View style={[styles.ambientGlow, { left: '45%', top: '55%', backgroundColor: 'rgba(34, 211, 238, 0.06)' }]} />
      <View style={[styles.ambientGlow, { right: '35%', top: '15%', backgroundColor: 'rgba(255, 0, 255, 0.05)' }]} />
    </>
  ), []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <LinearGradient
        colors={['#050008', '#0a0015', '#050008']}
        style={StyleSheet.absoluteFill}
      />

      {ambientGlows}

      {/* Score */}
      <View style={styles.scoreContainer}>
        <Text style={styles.score}>{score}</Text>
        <Text style={styles.lengthLabel}>Length: {snakeLength}</Text>
      </View>

      {/* Orbs */}
      {orbs.map((orb) => (
        <GlowingOrb
          key={orb.id}
          x={orb.x}
          y={orb.y}
          color={orb.color}
          size={orb.size}
        />
      ))}

      {/* Snake - render from tail to head */}
      {snake.slice().reverse().map((pos, reverseIndex) => {
        const index = snake.length - 1 - reverseIndex;
        return (
          <SnakeSegment
            key={index}
            x={pos.x}
            y={pos.y}
            index={index}
            total={snake.length}
            isHead={index === 0}
          />
        );
      })}

      {/* Floating Points */}
      {floatingPoints.map((fp) => (
        <FloatingPoints
          key={fp.id}
          points={fp.points}
          x={fp.x}
          y={fp.y}
          color={fp.color}
          onComplete={() => removeFloatingPoint(fp.id)}
        />
      ))}

      {/* Start/Game Over Overlay */}
      {!gameStarted && (
        <TouchableOpacity style={styles.overlay} onPress={resetGame} activeOpacity={1}>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          {gameOver ? (
            <View style={styles.gameOverContainer}>
              <Text style={styles.gameOverText}>CRASHED!</Text>
              <Text style={styles.finalScore}>Score: {score}</Text>
              <Text style={styles.finalLength}>Final Length: {snakeLength}</Text>
            </View>
          ) : (
            <Text style={styles.instructionText}>Touch to guide your snake</Text>
          )}
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  ambientGlow: {
    position: 'absolute',
    width: 250,
    height: 250,
    borderRadius: 125,
  },
  scoreContainer: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  score: {
    fontSize: 60,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  lengthLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.4)',
    marginTop: 4,
  },
  segment: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 15,
    elevation: 10,
  },
  headSegment: {
    shadowRadius: 25,
    zIndex: 100,
  },
  eye: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    top: 5,
  },
  leftEye: {
    left: 4,
  },
  rightEye: {
    right: 4,
  },
  orb: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'rgba(255, 0, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 0, 255, 0.1)',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 10,
    borderLeftWidth: 28,
    borderTopWidth: 18,
    borderBottomWidth: 18,
    borderLeftColor: 'rgba(255, 0, 255, 0.9)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  gameOverContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  gameOverText: {
    fontSize: 36,
    fontWeight: '300',
    color: '#FF00FF',
    marginBottom: 12,
    textShadowColor: '#FF00FF',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  finalScore: {
    fontSize: 22,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '300',
  },
  finalLength: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 8,
  },
  instructionText: {
    marginTop: 30,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.5)',
  },
});

export default NeonSlitherGame;
