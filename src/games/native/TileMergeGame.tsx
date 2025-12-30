/**
 * Native 2048 / Tile Merge Game
 *
 * Pure React Native implementation with swipe gestures
 * Features: Tile glow effects, merge animations, 3D tiles
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = 4;
const TILE_MARGIN = 8;
const BOARD_PADDING = 12;
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 32, 400);
const TILE_SIZE = (BOARD_SIZE - BOARD_PADDING * 2 - TILE_MARGIN * (GRID_SIZE + 1)) / GRID_SIZE;

// Colors for each tile value with glow
const TILE_COLORS: Record<number, { bg: string; text: string; glow: string }> = {
  0: { bg: 'rgba(255, 255, 255, 0.1)', text: 'transparent', glow: 'transparent' },
  2: { bg: '#eee4da', text: '#776e65', glow: '#eee4da' },
  4: { bg: '#ede0c8', text: '#776e65', glow: '#ede0c8' },
  8: { bg: '#f2b179', text: '#f9f6f2', glow: '#f2b179' },
  16: { bg: '#f59563', text: '#f9f6f2', glow: '#f59563' },
  32: { bg: '#f67c5f', text: '#f9f6f2', glow: '#f67c5f' },
  64: { bg: '#f65e3b', text: '#f9f6f2', glow: '#f65e3b' },
  128: { bg: '#edcf72', text: '#f9f6f2', glow: '#edcf72' },
  256: { bg: '#edcc61', text: '#f9f6f2', glow: '#edcc61' },
  512: { bg: '#edc850', text: '#f9f6f2', glow: '#F59E0B' },
  1024: { bg: '#edc53f', text: '#f9f6f2', glow: '#F59E0B' },
  2048: { bg: '#edc22e', text: '#f9f6f2', glow: '#FFD700' },
};

type Grid = number[][];
type Direction = 'up' | 'down' | 'left' | 'right';

// Track merged tiles for animation
type MergedTile = { row: number; col: number; value: number };

// Create empty grid
const createEmptyGrid = (): Grid => {
  return Array(GRID_SIZE)
    .fill(null)
    .map(() => Array(GRID_SIZE).fill(0));
};

// Add random tile (2 or 4)
const addRandomTile = (grid: Grid): { grid: Grid; newTile: { row: number; col: number } | null } => {
  const emptyCells: { row: number; col: number }[] = [];

  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (grid[row][col] === 0) {
        emptyCells.push({ row, col });
      }
    }
  }

  if (emptyCells.length === 0) return { grid, newTile: null };

  const { row, col } = emptyCells[Math.floor(Math.random() * emptyCells.length)];
  const newGrid = grid.map((r) => [...r]);
  newGrid[row][col] = Math.random() < 0.9 ? 2 : 4;

  return { grid: newGrid, newTile: { row, col } };
};

// Slide tiles in a row/column
const slideLine = (line: number[]): { newLine: number[]; score: number; mergePositions: number[] } => {
  let score = 0;
  const mergePositions: number[] = [];

  // Remove zeros
  let filtered = line.filter((n) => n !== 0);

  // Merge adjacent equal tiles
  for (let i = 0; i < filtered.length - 1; i++) {
    if (filtered[i] === filtered[i + 1]) {
      filtered[i] *= 2;
      score += filtered[i];
      filtered[i + 1] = 0;
      mergePositions.push(i);
    }
  }

  // Remove zeros again and pad
  filtered = filtered.filter((n) => n !== 0);
  while (filtered.length < GRID_SIZE) {
    filtered.push(0);
  }

  return { newLine: filtered, score, mergePositions };
};

// Move grid in direction
const moveGrid = (
  grid: Grid,
  direction: Direction
): { newGrid: Grid; score: number; moved: boolean; mergedTiles: MergedTile[] } => {
  let totalScore = 0;
  let moved = false;
  const newGrid = createEmptyGrid();
  const mergedTiles: MergedTile[] = [];

  for (let i = 0; i < GRID_SIZE; i++) {
    let line: number[] = [];

    // Extract line based on direction
    for (let j = 0; j < GRID_SIZE; j++) {
      switch (direction) {
        case 'left':
          line.push(grid[i][j]);
          break;
        case 'right':
          line.push(grid[i][GRID_SIZE - 1 - j]);
          break;
        case 'up':
          line.push(grid[j][i]);
          break;
        case 'down':
          line.push(grid[GRID_SIZE - 1 - j][i]);
          break;
      }
    }

    const { newLine, score, mergePositions } = slideLine(line);
    totalScore += score;

    // Check if line changed
    for (let j = 0; j < GRID_SIZE; j++) {
      if (line[j] !== newLine[j]) {
        moved = true;
      }
    }

    // Place line back based on direction
    for (let j = 0; j < GRID_SIZE; j++) {
      let row: number, col: number;
      switch (direction) {
        case 'left':
          row = i; col = j;
          break;
        case 'right':
          row = i; col = GRID_SIZE - 1 - j;
          break;
        case 'up':
          row = j; col = i;
          break;
        case 'down':
          row = GRID_SIZE - 1 - j; col = i;
          break;
      }
      newGrid[row][col] = newLine[j];

      // Track merged positions
      if (mergePositions.includes(j) && newLine[j] > 0) {
        mergedTiles.push({ row, col, value: newLine[j] });
      }
    }
  }

  return { newGrid, score: totalScore, moved, mergedTiles };
};

// Check if game is over
const isGameOver = (grid: Grid): boolean => {
  // Check for empty cells
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (grid[row][col] === 0) return false;
    }
  }

  // Check for possible merges
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const val = grid[row][col];
      if (col < GRID_SIZE - 1 && grid[row][col + 1] === val) return false;
      if (row < GRID_SIZE - 1 && grid[row + 1][col] === val) return false;
    }
  }

  return true;
};

// Tile component with animations
const Tile: React.FC<{
  value: number;
  row: number;
  col: number;
  isNew: boolean;
  isMerged: boolean;
}> = ({ value, row, col, isNew, isMerged }) => {
  const scaleAnim = useRef(new Animated.Value(isNew || isMerged ? 0 : 1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;

  // Pop-in animation for new tiles
  useEffect(() => {
    if (isNew && value > 0) {
      scaleAnim.setValue(0);
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 200,
        friction: 10,
        useNativeDriver: true,
      }).start();
    }
  }, [isNew, value, scaleAnim]);

  // Merge pop animation
  useEffect(() => {
    if (isMerged) {
      scaleAnim.setValue(0.8);
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1.15,
          tension: 300,
          friction: 8,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 200,
          friction: 10,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isMerged, scaleAnim]);

  // High value tile glow animation
  useEffect(() => {
    if (value >= 512) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.5,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      glowAnim.setValue(0);
    }
  }, [value, glowAnim]);

  const colors = TILE_COLORS[value] || TILE_COLORS[2048];
  const fontSize = value >= 1024 ? 24 : value >= 100 ? 32 : 40;
  const shouldGlow = value >= 128;

  return (
    <Animated.View
      style={[
        styles.tile,
        {
          left: BOARD_PADDING + TILE_MARGIN + col * (TILE_SIZE + TILE_MARGIN),
          top: BOARD_PADDING + TILE_MARGIN + row * (TILE_SIZE + TILE_MARGIN),
          width: TILE_SIZE,
          height: TILE_SIZE,
          backgroundColor: colors.bg,
          transform: [{ scale: scaleAnim }],
          shadowColor: shouldGlow ? colors.glow : 'transparent',
          shadowOpacity: value >= 512 ? glowAnim.interpolate({
            inputRange: [0.5, 1],
            outputRange: [0.6, 1],
          }) : shouldGlow ? 0.8 : 0,
          shadowRadius: value >= 512 ? 15 : shouldGlow ? 10 : 0,
        },
      ]}
    >
      {/* 3D highlight effect */}
      {value > 0 && (
        <>
          <View style={styles.tileHighlight} />
          <View style={styles.tileShadow} />
        </>
      )}

      {value > 0 && (
        <Text
          style={[
            styles.tileText,
            {
              color: colors.text,
              fontSize,
              textShadowColor: value >= 512 ? colors.glow : 'transparent',
              textShadowRadius: value >= 512 ? 8 : 0,
            },
          ]}
        >
          {value}
        </Text>
      )}
    </Animated.View>
  );
};

// Main game component
interface TileMergeGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const TileMergeGame: React.FC<TileMergeGameProps> = ({
  onGameOver,
  onScoreUpdate,
}) => {
  const [grid, setGrid] = useState<Grid>(() => {
    let g = createEmptyGrid();
    const first = addRandomTile(g);
    g = first.grid;
    const second = addRandomTile(g);
    return second.grid;
  });
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [newTilePos, setNewTilePos] = useState<{ row: number; col: number } | null>(null);
  const [mergedTiles, setMergedTiles] = useState<MergedTile[]>([]);

  // Board shake for invalid move
  const shakeAnim = useRef(new Animated.Value(0)).current;

  const shakeBoard = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 5, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  // Pan responder for swipe detection
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const minSwipe = 30;

        if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) {
          return;
        }

        let direction: Direction;

        if (Math.abs(dx) > Math.abs(dy)) {
          direction = dx > 0 ? 'right' : 'left';
        } else {
          direction = dy > 0 ? 'down' : 'up';
        }

        move(direction);
      },
    })
  ).current;

  const move = useCallback(
    (direction: Direction) => {
      if (gameOver) return;

      setGrid((currentGrid) => {
        const { newGrid, score: moveScore, moved, mergedTiles: merged } = moveGrid(
          currentGrid,
          direction
        );

        if (!moved) {
          shakeBoard();
          return currentGrid;
        }

        const { grid: gridWithNewTile, newTile } = addRandomTile(newGrid);

        // Track animations
        setNewTilePos(newTile);
        setMergedTiles(merged);

        // Clear animation states after animation completes
        setTimeout(() => {
          setNewTilePos(null);
          setMergedTiles([]);
        }, 200);

        // Update score
        if (moveScore > 0) {
          setScore((prev) => {
            const newScore = prev + moveScore;
            onScoreUpdate?.(newScore);
            if (newScore > bestScore) {
              setBestScore(newScore);
            }
            return newScore;
          });
        }

        // Check game over
        if (isGameOver(gridWithNewTile)) {
          setGameOver(true);
          onGameOver?.(score + moveScore);
        }

        return gridWithNewTile;
      });
    },
    [gameOver, score, bestScore, onGameOver, onScoreUpdate, shakeBoard]
  );

  const restart = useCallback(() => {
    let g = createEmptyGrid();
    const first = addRandomTile(g);
    g = first.grid;
    const second = addRandomTile(g);
    setGrid(second.grid);
    setScore(0);
    setGameOver(false);
    setNewTilePos(null);
    setMergedTiles([]);
  }, []);

  // Check if a tile is newly added
  const isNewTile = (row: number, col: number) => {
    return newTilePos?.row === row && newTilePos?.col === col;
  };

  // Check if a tile was just merged
  const isMergedTile = (row: number, col: number) => {
    return mergedTiles.some(t => t.row === row && t.col === col);
  };

  return (
    <View style={styles.container}>
      {/* Header with scores */}
      <View style={styles.header}>
        <Text style={styles.title}>2048</Text>
        <View style={styles.scoreBoxes}>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>SCORE</Text>
            <Text style={styles.scoreValue}>{score}</Text>
          </View>
          <View style={styles.scoreBox}>
            <Text style={styles.scoreLabel}>BEST</Text>
            <Text style={styles.scoreValue}>{bestScore}</Text>
          </View>
        </View>
      </View>

      {/* Game board */}
      <Animated.View
        style={[
          styles.boardContainer,
          { transform: [{ translateX: shakeAnim }] },
        ]}
        {...panResponder.panHandlers}
      >
        <View style={styles.board}>
          {/* Background cells */}
          {Array(GRID_SIZE)
            .fill(null)
            .map((_, row) =>
              Array(GRID_SIZE)
                .fill(null)
                .map((__, col) => (
                  <View
                    key={`bg-${row}-${col}`}
                    style={[
                      styles.backgroundCell,
                      {
                        left:
                          BOARD_PADDING +
                          TILE_MARGIN +
                          col * (TILE_SIZE + TILE_MARGIN),
                        top:
                          BOARD_PADDING +
                          TILE_MARGIN +
                          row * (TILE_SIZE + TILE_MARGIN),
                        width: TILE_SIZE,
                        height: TILE_SIZE,
                      },
                    ]}
                  />
                ))
            )}

          {/* Tiles */}
          {grid.map((row, rowIndex) =>
            row.map((value, colIndex) => (
              <Tile
                key={`tile-${rowIndex}-${colIndex}`}
                value={value}
                row={rowIndex}
                col={colIndex}
                isNew={isNewTile(rowIndex, colIndex)}
                isMerged={isMergedTile(rowIndex, colIndex)}
              />
            ))
          )}
        </View>
      </Animated.View>

      {/* Swipe hint */}
      <Text style={styles.hint}>Swipe to merge tiles!</Text>

      {/* New game button */}
      <TouchableOpacity style={styles.newGameButton} onPress={restart}>
        <Text style={styles.newGameText}>New Game</Text>
      </TouchableOpacity>

      {/* Game over overlay */}
      {gameOver && (
        <View style={styles.gameOverOverlay}>
          <View style={styles.gameOverBox}>
            <Text style={styles.gameOverText}>Game Over!</Text>
            <Text style={styles.finalScore}>Score: {score}</Text>
            <TouchableOpacity style={styles.tryAgainButton} onPress={restart}>
              <Text style={styles.tryAgainText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0D1321',
    alignItems: 'center',
    paddingTop: 60,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: BOARD_SIZE,
    marginBottom: 20,
  },
  title: {
    fontSize: 48,
    fontWeight: 'bold',
    color: '#F59E0B',
    textShadowColor: '#F59E0B',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  scoreBoxes: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreBox: {
    backgroundColor: '#1A1D26',
    borderRadius: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    alignItems: 'center',
    minWidth: 80,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.6)',
    marginBottom: 4,
  },
  scoreValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  boardContainer: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: '#1A1D26',
    borderRadius: 12,
  },
  backgroundCell: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
  },
  tile: {
    position: 'absolute',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  tileHighlight: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: '50%',
    height: '25%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 4,
  },
  tileShadow: {
    position: 'absolute',
    bottom: 3,
    left: '40%',
    right: 3,
    height: '25%',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    borderRadius: 4,
  },
  tileText: {
    fontWeight: 'bold',
    textShadowOffset: { width: 0, height: 0 },
  },
  hint: {
    marginTop: 24,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  newGameButton: {
    marginTop: 16,
    backgroundColor: '#14B8A6',
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 8,
    shadowColor: '#14B8A6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  newGameText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  gameOverOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gameOverBox: {
    backgroundColor: '#1A1D26',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#EF4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  gameOverText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#EF4444',
    marginBottom: 16,
    textShadowColor: '#EF4444',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  finalScore: {
    fontSize: 24,
    color: '#FFFFFF',
    marginBottom: 24,
  },
  tryAgainButton: {
    backgroundColor: '#14B8A6',
    paddingHorizontal: 48,
    paddingVertical: 16,
    borderRadius: 8,
    shadowColor: '#14B8A6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  tryAgainText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
});

export default TileMergeGame;
