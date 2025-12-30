/**
 * Native Snake Game - Clean Teal Style Optimized
 *
 * Minimalist design with cute snake, haptics, and floating points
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
import { FloatingPoints } from './components';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const GRID_SIZE = 20;
const CELL_SIZE = Math.floor(SCREEN_WIDTH / GRID_SIZE);
const BOARD_WIDTH = CELL_SIZE * GRID_SIZE;
const BOARD_HEIGHT = Math.floor(SCREEN_HEIGHT * 0.7 / CELL_SIZE) * CELL_SIZE;
const ROWS = Math.floor(BOARD_HEIGHT / CELL_SIZE);
const INITIAL_SPEED = 120;
const SPEED_INCREMENT = 3;
const MIN_SPEED = 60;

type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';
type Position = { x: number; y: number };

const COLORS = {
  snake: '#FFFFFF',
  snakeEye: '#2D3748',
  food: '#F56565',
  foodGlow: '#FC8181',
};

interface SnakeGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Snake head with cute eyes - memoized
const SnakeHead = React.memo(({ x, y, direction, cellSize }: { x: number; y: number; direction: Direction; cellSize: number }) => {
  const getEyePositions = () => {
    const eyeSize = cellSize * 0.2;
    const eyeOffset = cellSize * 0.2;

    switch (direction) {
      case 'RIGHT':
        return [
          { top: eyeOffset, right: eyeOffset },
          { bottom: eyeOffset, right: eyeOffset },
        ];
      case 'LEFT':
        return [
          { top: eyeOffset, left: eyeOffset },
          { bottom: eyeOffset, left: eyeOffset },
        ];
      case 'UP':
        return [
          { top: eyeOffset, left: eyeOffset },
          { top: eyeOffset, right: eyeOffset },
        ];
      case 'DOWN':
        return [
          { bottom: eyeOffset, left: eyeOffset },
          { bottom: eyeOffset, right: eyeOffset },
        ];
    }
  };

  const eyePositions = getEyePositions();
  const eyeSize = cellSize * 0.2;

  return (
    <View
      style={[
        styles.snakeHead,
        {
          left: x * cellSize,
          top: y * cellSize,
          width: cellSize - 2,
          height: cellSize - 2,
          borderRadius: cellSize / 2,
        },
      ]}
    >
      {eyePositions.map((pos, i) => (
        <View
          key={i}
          style={[
            styles.eye,
            {
              width: eyeSize,
              height: eyeSize,
              borderRadius: eyeSize / 2,
              ...pos,
            },
          ]}
        />
      ))}
    </View>
  );
});

// Snake body segment - memoized with gradient color
const SnakeSegment = React.memo(({ x, y, cellSize, index, total }: { x: number; y: number; cellSize: number; index: number; total: number }) => {
  const progress = index / Math.max(1, total);
  const size = cellSize - 2 - (progress * 4);
  const opacity = 1 - progress * 0.4;

  // Gradient from white to light teal
  const r = Math.round(255 - progress * 80);
  const g = Math.round(255 - progress * 20);
  const b = Math.round(255 - progress * 40);

  return (
    <View
      style={[
        styles.snakeSegment,
        {
          left: x * cellSize + (cellSize - size) / 2,
          top: y * cellSize + (cellSize - size) / 2,
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity,
          backgroundColor: `rgb(${r}, ${g}, ${b})`,
        },
      ]}
    />
  );
});

// Animated food - memoized with glow
const Food = React.memo(({ x, y, cellSize }: { x: number; y: number; cellSize: number }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 500, useNativeDriver: true }),
      ])
    ).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.6, duration: 400, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseAnim, glowAnim]);

  return (
    <Animated.View
      style={[
        styles.food,
        {
          left: x * cellSize + 2,
          top: y * cellSize + 2,
          width: cellSize - 4,
          height: cellSize - 4,
          borderRadius: (cellSize - 4) / 2,
          transform: [{ scale: pulseAnim }],
          shadowOpacity: glowAnim,
        },
      ]}
    />
  );
});

interface FloatingPoint {
  id: number;
  points: number;
  x: number;
  y: number;
}

const SnakeGame: React.FC<SnakeGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [snake, setSnake] = useState<Position[]>([{ x: 10, y: Math.floor(ROWS / 2) }]);
  const [food, setFood] = useState<Position>({ x: 15, y: Math.floor(ROWS / 2) });
  const [direction, setDirection] = useState<Direction>('RIGHT');
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  const [gameStarted, setGameStarted] = useState(false);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const directionRef = useRef(direction);
  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const foodRef = useRef(food);

  // Show floating points
  const showPoints = useCallback((points: number, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const generateFood = useCallback((currentSnake: Position[]): Position => {
    let newFood: Position;
    do {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * ROWS),
      };
    } while (currentSnake.some(seg => seg.x === newFood.x && seg.y === newFood.y));
    return newFood;
  }, []);

  const resetGame = useCallback(() => {
    haptics.medium();
    const initialSnake = [{ x: 10, y: Math.floor(ROWS / 2) }];
    const newFood = generateFood(initialSnake);
    setSnake(initialSnake);
    setFood(newFood);
    foodRef.current = newFood;
    setDirection('RIGHT');
    directionRef.current = 'RIGHT';
    setGameOver(false);
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setGameStarted(true);
    setFloatingPoints([]);
  }, [generateFood]);

  const moveSnake = useCallback(() => {
    setSnake(currentSnake => {
      const head = currentSnake[0];
      const dir = directionRef.current;

      let newHead: Position;
      switch (dir) {
        case 'UP':
          newHead = { x: head.x, y: head.y - 1 };
          break;
        case 'DOWN':
          newHead = { x: head.x, y: head.y + 1 };
          break;
        case 'LEFT':
          newHead = { x: head.x - 1, y: head.y };
          break;
        case 'RIGHT':
          newHead = { x: head.x + 1, y: head.y };
          break;
      }

      // Wall collision
      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= ROWS) {
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        return currentSnake;
      }

      // Self collision
      if (currentSnake.some(seg => seg.x === newHead.x && seg.y === newHead.y)) {
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        return currentSnake;
      }

      const newSnake = [newHead, ...currentSnake];
      const currentFood = foodRef.current;

      // Food collision
      if (newHead.x === currentFood.x && newHead.y === currentFood.y) {
        haptics.success();
        const newScore = score + 10;
        setScore(newScore);
        onScoreUpdate?.(newScore);
        setSpeed(s => Math.max(MIN_SPEED, s - SPEED_INCREMENT));

        // Show floating points at food position
        showPoints(10, currentFood.x * CELL_SIZE + 150, currentFood.y * CELL_SIZE + 150);

        const newFood = generateFood(newSnake);
        foodRef.current = newFood;
        setFood(newFood);
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [score, generateFood, onScoreUpdate, showPoints]);

  // Game loop
  useEffect(() => {
    if (gameStarted && !gameOver) {
      gameLoopRef.current = setInterval(moveSnake, speed);
      return () => {
        if (gameLoopRef.current) clearInterval(gameLoopRef.current);
      };
    }
  }, [gameStarted, gameOver, speed, moveSnake]);

  // Game over callback
  useEffect(() => {
    if (gameOver) {
      onGameOver?.(score);
    }
  }, [gameOver, score, onGameOver]);

  // Swipe handler with haptics - memoized
  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const minSwipe = 20;

        if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) return;

        const currentDir = directionRef.current;
        let changed = false;

        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > 0 && currentDir !== 'LEFT') {
            directionRef.current = 'RIGHT';
            setDirection('RIGHT');
            changed = true;
          } else if (dx < 0 && currentDir !== 'RIGHT') {
            directionRef.current = 'LEFT';
            setDirection('LEFT');
            changed = true;
          }
        } else {
          if (dy > 0 && currentDir !== 'UP') {
            directionRef.current = 'DOWN';
            setDirection('DOWN');
            changed = true;
          } else if (dy < 0 && currentDir !== 'DOWN') {
            directionRef.current = 'UP';
            setDirection('UP');
            changed = true;
          }
        }

        if (changed) {
          haptics.light();
        }
      },
    }),
  []);

  // Memoized grid for performance
  const gridCells = useMemo(() => (
    Array.from({ length: ROWS }).map((_, row) =>
      Array.from({ length: GRID_SIZE }).map((__, col) => (
        <View
          key={`${row}-${col}`}
          style={[
            styles.gridCell,
            {
              left: col * CELL_SIZE,
              top: row * CELL_SIZE,
              width: CELL_SIZE,
              height: CELL_SIZE,
            },
          ]}
        />
      ))
    )
  ), []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Teal Gradient Background */}
      <LinearGradient
        colors={['#4A9D8E', '#3D8B7D', '#2F7A6C']}
        style={StyleSheet.absoluteFill}
      />

      {/* Subtle grid pattern - memoized */}
      <View style={styles.gridOverlay}>
        {gridCells}
      </View>

      {/* Score */}
      <View style={styles.scoreContainer}>
        <Text style={styles.score}>{score}</Text>
      </View>

      {/* Game Board */}
      <View style={[styles.board, { width: BOARD_WIDTH, height: BOARD_HEIGHT }]}>
        {/* Snake body */}
        {snake.slice(1).map((segment, index) => (
          <SnakeSegment
            key={`body-${index}`}
            x={segment.x}
            y={segment.y}
            cellSize={CELL_SIZE}
            index={index + 1}
            total={snake.length}
          />
        ))}

        {/* Snake head */}
        <SnakeHead
          x={snake[0].x}
          y={snake[0].y}
          direction={direction}
          cellSize={CELL_SIZE}
        />

        {/* Food */}
        <Food x={food.x} y={food.y} cellSize={CELL_SIZE} />

        {/* Floating Points */}
        {floatingPoints.map(fp => (
          <FloatingPoints
            key={fp.id}
            points={fp.points}
            x={fp.x}
            y={fp.y}
            color="#FFFFFF"
            onComplete={() => removeFloatingPoint(fp.id)}
          />
        ))}
      </View>

      {/* Start/Game Over Overlay */}
      {!gameStarted && (
        <TouchableOpacity style={styles.overlay} onPress={resetGame} activeOpacity={1}>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          {gameOver && (
            <Text style={styles.gameOverText}>Score: {score}</Text>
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
  gridCell: {
    position: 'absolute',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  scoreContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  score: {
    fontSize: 64,
    fontWeight: '200',
    color: 'rgba(255, 255, 255, 0.9)',
  },
  board: {
    position: 'absolute',
    top: 150,
    left: 0,
  },
  snakeSegment: {
    position: 'absolute',
    backgroundColor: COLORS.snake,
  },
  snakeHead: {
    position: 'absolute',
    backgroundColor: COLORS.snake,
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 6,
  },
  eye: {
    position: 'absolute',
    backgroundColor: COLORS.snakeEye,
  },
  food: {
    position: 'absolute',
    backgroundColor: COLORS.food,
    shadowColor: COLORS.foodGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 8,
    elevation: 6,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 8,
    borderLeftWidth: 24,
    borderTopWidth: 16,
    borderBottomWidth: 16,
    borderLeftColor: 'rgba(255, 255, 255, 0.9)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  gameOverText: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
  },
});

export default SnakeGame;
