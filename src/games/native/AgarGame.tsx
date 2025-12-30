/**
 * Native Agar.io-style Game - Neon Cells
 *
 * Optimized with haptics, floating points, and smooth animations
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
const INITIAL_SIZE = 35;
const MIN_FOOD_SIZE = 10;
const MAX_FOOD_SIZE = 16;
const FOOD_COUNT = 50;
const ENEMY_COUNT = 6;
const PLAYER_SPEED = 4.5;

type Position = { x: number; y: number };
type Cell = Position & { size: number; color: string; id: number };
type FloatingPoint = { id: number; points: number; x: number; y: number; color: string };

const CELL_COLORS = [
  '#00FF88', // Neon Green
  '#FF0080', // Hot Pink
  '#00D4FF', // Cyan
  '#FFD700', // Gold
  '#FF4444', // Red
  '#AA66FF', // Purple
  '#00FFCC', // Teal
  '#FF8800', // Orange
];

const getRandomColor = () => CELL_COLORS[Math.floor(Math.random() * CELL_COLORS.length)];

interface AgarGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Glowing cell - simplified for performance
const GlowingCell = React.memo(({
  x,
  y,
  size,
  color,
  score,
  isPlayer = false,
}: {
  x: number;
  y: number;
  size: number;
  color: string;
  score?: number;
  isPlayer?: boolean;
}) => {
  return (
    <View
      style={[
        styles.cell,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          shadowColor: color,
          shadowOpacity: isPlayer ? 1 : 0.8,
          borderWidth: isPlayer ? 3 : 0,
          borderColor: isPlayer ? 'rgba(255,255,255,0.5)' : 'transparent',
        },
      ]}
    >
      {/* Inner glow */}
      <View style={[styles.innerGlow, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
      {score !== undefined && size > 28 && (
        <Text
          style={[
            styles.cellScore,
            { fontSize: Math.max(10, Math.min(18, size * 0.32)) },
          ]}
        >
          {score}
        </Text>
      )}
    </View>
  );
});

// Simple food pellet - no animation for performance
const FoodPellet = React.memo(({ x, y, size, color }: { x: number; y: number; size: number; color: string }) => {
  return (
    <View
      style={[
        styles.food,
        {
          left: x - size / 2,
          top: y - size / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          shadowColor: color,
        },
      ]}
    />
  );
});

const AgarGame: React.FC<AgarGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [playerPos, setPlayerPos] = useState<Position>({ x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 });
  const [playerSize, setPlayerSize] = useState(INITIAL_SIZE);
  const [score, setScore] = useState(0);
  const [food, setFood] = useState<Cell[]>([]);
  const [enemies, setEnemies] = useState<Cell[]>([]);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [playerColor] = useState('#00FF88');
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const targetRef = useRef<Position>({ x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 });
  const playerRef = useRef<Position & { size: number }>({
    x: SCREEN_WIDTH / 2,
    y: SCREEN_HEIGHT / 2,
    size: INITIAL_SIZE,
  });
  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const enemiesRef = useRef<Cell[]>([]);
  const foodRef = useRef<Cell[]>([]);
  const idCounter = useRef(0);
  const scoreRef = useRef(0);

  const addFloatingPoint = useCallback((points: number, x: number, y: number, color: string) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y, color }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const generateFood = useCallback((): Cell[] => {
    const newFood: Cell[] = [];
    for (let i = 0; i < FOOD_COUNT; i++) {
      newFood.push({
        id: idCounter.current++,
        x: Math.random() * (SCREEN_WIDTH - 60) + 30,
        y: Math.random() * (SCREEN_HEIGHT - 60) + 30,
        size: MIN_FOOD_SIZE + Math.random() * (MAX_FOOD_SIZE - MIN_FOOD_SIZE),
        color: getRandomColor(),
      });
    }
    return newFood;
  }, []);

  const generateEnemies = useCallback((): Cell[] => {
    const newEnemies: Cell[] = [];
    for (let i = 0; i < ENEMY_COUNT; i++) {
      const size = 25 + Math.random() * 45;
      newEnemies.push({
        id: idCounter.current++,
        x: Math.random() * (SCREEN_WIDTH - 120) + 60,
        y: Math.random() * (SCREEN_HEIGHT - 120) + 60,
        size,
        color: getRandomColor(),
      });
    }
    return newEnemies;
  }, []);

  const resetGame = useCallback(() => {
    haptics.medium();
    const initialFood = generateFood();
    const initialEnemies = generateEnemies();

    setPlayerPos({ x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 });
    setPlayerSize(INITIAL_SIZE);
    setScore(0);
    scoreRef.current = 0;
    setFood(initialFood);
    setEnemies(initialEnemies);
    setGameOver(false);
    setGameStarted(true);
    setFloatingPoints([]);

    playerRef.current = { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2, size: INITIAL_SIZE };
    targetRef.current = { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 };
    foodRef.current = initialFood;
    enemiesRef.current = initialEnemies;
  }, [generateFood, generateEnemies]);

  const checkCollision = (p1: Position & { size: number }, p2: Position & { size: number }) => {
    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    return distance < (p1.size + p2.size) / 2 * 0.65;
  };

  const gameLoop = useCallback(() => {
    const player = playerRef.current;
    const target = targetRef.current;

    // Smooth movement towards target
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance > 5) {
      const speed = PLAYER_SPEED * (35 / Math.max(35, player.size));
      player.x += (dx / distance) * speed;
      player.y += (dy / distance) * speed;

      player.x = Math.max(player.size / 2, Math.min(SCREEN_WIDTH - player.size / 2, player.x));
      player.y = Math.max(player.size / 2, Math.min(SCREEN_HEIGHT - player.size / 2, player.y));
    }

    // Check food collision
    let pointsGained = 0;
    let newSize = player.size;
    const remainingFood: Cell[] = [];

    for (const f of foodRef.current) {
      if (checkCollision(player, { ...f, size: f.size })) {
        const pts = Math.floor(f.size);
        pointsGained += pts;
        newSize += f.size * 0.12;
        addFloatingPoint(pts, f.x, f.y, f.color);
        haptics.light();
      } else {
        remainingFood.push(f);
      }
    }

    // Spawn new food
    while (remainingFood.length < FOOD_COUNT) {
      remainingFood.push({
        id: idCounter.current++,
        x: Math.random() * (SCREEN_WIDTH - 60) + 30,
        y: Math.random() * (SCREEN_HEIGHT - 60) + 30,
        size: MIN_FOOD_SIZE + Math.random() * (MAX_FOOD_SIZE - MIN_FOOD_SIZE),
        color: getRandomColor(),
      });
    }
    foodRef.current = remainingFood;

    // Move enemies and check collision
    const updatedEnemies: Cell[] = [];
    for (const enemy of enemiesRef.current) {
      const edx = player.x - enemy.x;
      const edy = player.y - enemy.y;
      const eDist = Math.sqrt(edx * edx + edy * edy);

      const enemySpeed = 2 * (35 / Math.max(35, enemy.size));
      let nx = enemy.x;
      let ny = enemy.y;

      if (eDist > 0 && eDist < 300) {
        if (enemy.size > player.size * 1.15) {
          nx += (edx / eDist) * enemySpeed;
          ny += (edy / eDist) * enemySpeed;
        } else if (player.size > enemy.size * 1.15) {
          nx -= (edx / eDist) * enemySpeed * 0.8;
          ny -= (edy / eDist) * enemySpeed * 0.8;
        }
      } else {
        nx += (Math.random() - 0.5) * 3;
        ny += (Math.random() - 0.5) * 3;
      }

      nx = Math.max(enemy.size / 2, Math.min(SCREEN_WIDTH - enemy.size / 2, nx));
      ny = Math.max(enemy.size / 2, Math.min(SCREEN_HEIGHT - enemy.size / 2, ny));

      const updatedEnemy = { ...enemy, x: nx, y: ny };

      if (checkCollision(player, updatedEnemy)) {
        if (player.size > updatedEnemy.size * 1.15) {
          const pts = Math.floor(updatedEnemy.size * 3);
          pointsGained += pts;
          newSize += updatedEnemy.size * 0.25;
          addFloatingPoint(pts, updatedEnemy.x, updatedEnemy.y, updatedEnemy.color);
          haptics.medium();

          // Spawn replacement enemy
          const size = 25 + Math.random() * 45;
          updatedEnemies.push({
            id: idCounter.current++,
            x: Math.random() < 0.5 ? -50 : SCREEN_WIDTH + 50,
            y: Math.random() * SCREEN_HEIGHT,
            size,
            color: getRandomColor(),
          });
        } else if (updatedEnemy.size > player.size * 1.15) {
          haptics.error();
          setGameOver(true);
          setGameStarted(false);
          onGameOver?.(scoreRef.current + pointsGained);
          return;
        } else {
          updatedEnemies.push(updatedEnemy);
        }
      } else {
        // Enemy eats food
        for (let i = 0; i < foodRef.current.length; i++) {
          const f = foodRef.current[i];
          if (checkCollision(updatedEnemy, { ...f, size: f.size })) {
            updatedEnemy.size += f.size * 0.08;
            foodRef.current.splice(i, 1);
            break;
          }
        }
        updatedEnemies.push(updatedEnemy);
      }
    }
    enemiesRef.current = updatedEnemies;

    // Update state
    if (pointsGained > 0) {
      const newScore = scoreRef.current + pointsGained;
      scoreRef.current = newScore;
      setScore(newScore);
      onScoreUpdate?.(newScore);
    }
    if (newSize !== player.size) {
      player.size = newSize;
      setPlayerSize(newSize);
    }
    setPlayerPos({ x: player.x, y: player.y });
    setFood([...foodRef.current]);
    setEnemies([...enemiesRef.current]);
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

  // Memoized grid for performance
  const gridLines = useMemo(() => (
    <View style={styles.gridOverlay}>
      {Array.from({ length: 15 }).map((_, i) => (
        <View
          key={`h-${i}`}
          style={[styles.gridLine, { top: (SCREEN_HEIGHT / 15) * i, left: 0, right: 0, height: 1 }]}
        />
      ))}
      {Array.from({ length: 12 }).map((_, i) => (
        <View
          key={`v-${i}`}
          style={[styles.gridLine, { left: (SCREEN_WIDTH / 12) * i, top: 0, bottom: 0, width: 1 }]}
        />
      ))}
    </View>
  ), []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <LinearGradient
        colors={['#050510', '#0a0a1a', '#050510']}
        style={StyleSheet.absoluteFill}
      />

      {gridLines}

      {/* Score Display */}
      <View style={styles.scoreContainer}>
        <Text style={styles.scoreLabel}>SCORE</Text>
        <Text style={styles.score}>{score}</Text>
        <Text style={styles.sizeLabel}>Size: {Math.floor(playerSize)}</Text>
      </View>

      {/* Food */}
      {food.map((f) => (
        <FoodPellet key={f.id} x={f.x} y={f.y} size={f.size} color={f.color} />
      ))}

      {/* Enemies */}
      {enemies.map((e) => (
        <GlowingCell
          key={e.id}
          x={e.x}
          y={e.y}
          size={e.size}
          color={e.color}
          score={Math.floor(e.size)}
        />
      ))}

      {/* Player */}
      {gameStarted && (
        <GlowingCell
          x={playerPos.x}
          y={playerPos.y}
          size={playerSize}
          color={playerColor}
          score={Math.floor(playerSize)}
          isPlayer
        />
      )}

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
          {gameOver && (
            <View style={styles.gameOverContainer}>
              <Text style={styles.gameOverText}>EATEN!</Text>
              <Text style={styles.finalScore}>Score: {score}</Text>
              <Text style={styles.finalSize}>Final Size: {Math.floor(playerSize)}</Text>
            </View>
          )}
          {!gameOver && (
            <Text style={styles.instructionText}>Touch and drag to move</Text>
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
  gridOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
  },
  scoreContainer: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  scoreLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.4)',
    letterSpacing: 3,
  },
  score: {
    fontSize: 52,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  sizeLabel: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.4)',
    marginTop: 4,
  },
  cell: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 20,
    elevation: 12,
  },
  innerGlow: {
    position: 'absolute',
    width: '50%',
    height: '50%',
    borderRadius: 100,
    opacity: 0.3,
  },
  cellScore: {
    color: 'rgba(255, 255, 255, 0.95)',
    fontWeight: '700',
  },
  food: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 6,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'rgba(0, 255, 136, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 10,
    borderLeftWidth: 28,
    borderTopWidth: 18,
    borderBottomWidth: 18,
    borderLeftColor: 'rgba(0, 255, 136, 0.9)',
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
    color: '#FF0080',
    marginBottom: 12,
    textShadowColor: '#FF0080',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  finalScore: {
    fontSize: 22,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '300',
  },
  finalSize: {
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

export default AgarGame;
