/**
 * Native 2048 Game - Clean Modern Style
 *
 * Swipe to merge tiles and reach 2048!
 */

import React, { useCallback, useRef, useState } from 'react';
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

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = 4;
const BOARD_PADDING = 8;
const CELL_GAP = 8;
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 40, 380);
const CELL_SIZE = (BOARD_SIZE - BOARD_PADDING * 2 - CELL_GAP * (GRID_SIZE - 1)) / GRID_SIZE;

type Grid = (number | null)[][];

interface Game2048Props {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Tile colors based on value
const getTileColors = (value: number): { bg: string; text: string } => {
  const colors: Record<number, { bg: string; text: string }> = {
    2: { bg: '#EEE4DA', text: '#776E65' },
    4: { bg: '#EDE0C8', text: '#776E65' },
    8: { bg: '#F2B179', text: '#F9F6F2' },
    16: { bg: '#F59563', text: '#F9F6F2' },
    32: { bg: '#F67C5F', text: '#F9F6F2' },
    64: { bg: '#F65E3B', text: '#F9F6F2' },
    128: { bg: '#EDCF72', text: '#F9F6F2' },
    256: { bg: '#EDCC61', text: '#F9F6F2' },
    512: { bg: '#EDC850', text: '#F9F6F2' },
    1024: { bg: '#EDC53F', text: '#F9F6F2' },
    2048: { bg: '#EDC22E', text: '#F9F6F2' },
  };
  return colors[value] || { bg: '#3C3A32', text: '#F9F6F2' };
};

// Animated tile
const Tile = React.memo(({ value, isNew }: { value: number; isNew: boolean }) => {
  const scaleAnim = useRef(new Animated.Value(isNew ? 0 : 1)).current;
  const colors = getTileColors(value);

  React.useEffect(() => {
    if (isNew) {
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 4,
        tension: 100,
        useNativeDriver: true,
      }).start();
    }
  }, [isNew, scaleAnim]);

  const fontSize = value >= 1000 ? 24 : value >= 100 ? 32 : 40;

  return (
    <Animated.View
      style={[
        styles.tile,
        { backgroundColor: colors.bg, transform: [{ scale: scaleAnim }] },
      ]}
    >
      <Text style={[styles.tileText, { color: colors.text, fontSize }]}>
        {value}
      </Text>
    </Animated.View>
  );
});

const Game2048: React.FC<Game2048Props> = ({ onGameOver, onScoreUpdate }) => {
  const [grid, setGrid] = useState<Grid>([]);
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [newTiles, setNewTiles] = useState<Set<string>>(new Set());

  const createEmptyGrid = (): Grid => {
    return Array(GRID_SIZE).fill(null).map(() => Array(GRID_SIZE).fill(null));
  };

  const getEmptyCells = (g: Grid): { row: number; col: number }[] => {
    const empty: { row: number; col: number }[] = [];
    g.forEach((row, rowIdx) => {
      row.forEach((cell, colIdx) => {
        if (!cell) empty.push({ row: rowIdx, col: colIdx });
      });
    });
    return empty;
  };

  const addRandomTile = (g: Grid): Grid => {
    const empty = getEmptyCells(g);
    if (empty.length === 0) return g;

    const { row, col } = empty[Math.floor(Math.random() * empty.length)];
    const newGrid = g.map(r => [...r]);
    newGrid[row][col] = Math.random() < 0.9 ? 2 : 4;
    setNewTiles(new Set([`${row}-${col}`]));
    return newGrid;
  };

  const initGame = useCallback(() => {
    let newGrid = createEmptyGrid();
    newGrid = addRandomTile(newGrid);
    newGrid = addRandomTile(newGrid);
    setGrid(newGrid);
    setScore(0);
    setGameOver(false);
    setWon(false);
  }, []);

  const canMove = (g: Grid): boolean => {
    // Check for empty cells
    if (getEmptyCells(g).length > 0) return true;

    // Check for adjacent cells with same value
    for (let row = 0; row < GRID_SIZE; row++) {
      for (let col = 0; col < GRID_SIZE; col++) {
        const val = g[row][col];
        if (
          (row < GRID_SIZE - 1 && g[row + 1][col] === val) ||
          (col < GRID_SIZE - 1 && g[row][col + 1] === val)
        ) {
          return true;
        }
      }
    }
    return false;
  };

  const moveGrid = useCallback((direction: 'up' | 'down' | 'left' | 'right'): boolean => {
    if (gameOver || !gameStarted) return false;

    let newGrid = grid.map(row => [...row]);
    let moved = false;
    let pointsGained = 0;

    const rotateLeft = (g: Grid): Grid => {
      const n = g.length;
      return g[0].map((_, i) => g.map(row => row[n - 1 - i]));
    };

    const rotateRight = (g: Grid): Grid => {
      const n = g.length;
      return g[0].map((_, i) => g.map(row => row[i]).reverse());
    };

    // Rotate grid so we always slide left
    if (direction === 'up') {
      newGrid = rotateLeft(newGrid);
    } else if (direction === 'down') {
      newGrid = rotateRight(newGrid);
    } else if (direction === 'right') {
      newGrid = newGrid.map(row => [...row].reverse());
    }

    // Slide and merge left
    for (let row = 0; row < GRID_SIZE; row++) {
      const filtered = newGrid[row].filter((x): x is number => x !== null);
      const merged: number[] = [];
      let skip = false;

      for (let i = 0; i < filtered.length; i++) {
        if (skip) {
          skip = false;
          continue;
        }
        if (filtered[i] === filtered[i + 1]) {
          const newVal = filtered[i] * 2;
          merged.push(newVal);
          pointsGained += newVal;
          if (newVal === 2048) setWon(true);
          skip = true;
          moved = true;
        } else {
          merged.push(filtered[i]);
        }
      }

      const newRow = [...merged, ...Array(GRID_SIZE - merged.length).fill(null)];
      if (JSON.stringify(newRow) !== JSON.stringify(newGrid[row].filter((x): x is number => x !== null).concat(Array(GRID_SIZE - newGrid[row].filter(x => x !== null).length).fill(null)))) {
        moved = true;
      }
      newGrid[row] = newRow;
    }

    // Rotate back
    if (direction === 'up') {
      newGrid = rotateRight(newGrid);
    } else if (direction === 'down') {
      newGrid = rotateLeft(newGrid);
    } else if (direction === 'right') {
      newGrid = newGrid.map(row => [...row].reverse());
    }

    if (moved) {
      haptics.light();
      newGrid = addRandomTile(newGrid);
      setGrid(newGrid);

      const newScore = score + pointsGained;
      setScore(newScore);
      if (newScore > bestScore) setBestScore(newScore);
      onScoreUpdate?.(newScore);

      if (!canMove(newGrid)) {
        haptics.error();
        setGameOver(true);
        onGameOver?.(newScore);
      }
    }

    return moved;
  }, [grid, gameOver, gameStarted, score, bestScore, onGameOver, onScoreUpdate]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gesture) => {
        const { dx, dy } = gesture;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);

        if (absX < 20 && absY < 20) return;

        if (absX > absY) {
          moveGrid(dx > 0 ? 'right' : 'left');
        } else {
          moveGrid(dy > 0 ? 'down' : 'up');
        }
      },
    })
  ).current;

  const startGame = useCallback(() => {
    haptics.medium();
    initGame();
    setGameStarted(true);
  }, [initGame]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#FAF8EF', '#FDF6E3', '#FAF8EF']}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>2048</Text>
        <View style={styles.scoresContainer}>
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

      {/* Game Board */}
      <View style={styles.boardContainer} {...panResponder.panHandlers}>
        <View style={styles.board}>
          {/* Background cells */}
          {Array(GRID_SIZE).fill(null).map((_, row) =>
            Array(GRID_SIZE).fill(null).map((_, col) => (
              <View
                key={`bg-${row}-${col}`}
                style={[
                  styles.backgroundCell,
                  {
                    left: BOARD_PADDING + col * (CELL_SIZE + CELL_GAP),
                    top: BOARD_PADDING + row * (CELL_SIZE + CELL_GAP),
                  },
                ]}
              />
            ))
          )}
          {/* Tiles */}
          {grid.map((row, rowIdx) =>
            row.map((cell, colIdx) =>
              cell ? (
                <View
                  key={`tile-${rowIdx}-${colIdx}`}
                  style={[
                    styles.tileContainer,
                    {
                      left: BOARD_PADDING + colIdx * (CELL_SIZE + CELL_GAP),
                      top: BOARD_PADDING + rowIdx * (CELL_SIZE + CELL_GAP),
                    },
                  ]}
                >
                  <Tile value={cell} isNew={newTiles.has(`${rowIdx}-${colIdx}`)} />
                </View>
              ) : null
            )
          )}
        </View>
      </View>

      {/* Instructions */}
      <Text style={styles.instructions}>Swipe to move tiles</Text>

      {/* Win message */}
      {won && !gameOver && (
        <View style={styles.messageContainer}>
          <Text style={styles.winText}>You reached 2048!</Text>
        </View>
      )}

      {/* Game Over */}
      {gameOver && (
        <View style={styles.messageContainer}>
          <Text style={styles.gameOverText}>Game Over!</Text>
          <Text style={styles.finalScore}>Score: {score}</Text>
        </View>
      )}

      {/* Start/Play Again Overlay */}
      {(!gameStarted || gameOver) && (
        <TouchableOpacity
          style={[styles.overlay, gameOver && styles.overlayLight]}
          onPress={startGame}
          activeOpacity={1}
        >
          {!gameStarted && (
            <>
              <View style={styles.playButton}>
                <View style={styles.playIcon} />
              </View>
              <Text style={styles.instructionText}>Swipe to merge tiles!</Text>
            </>
          )}
          {gameOver && (
            <View style={styles.playAgainContainer}>
              <Text style={styles.playAgainText}>Tap to play again</Text>
            </View>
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
  header: {
    paddingTop: 50,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 48,
    fontWeight: '700',
    color: '#776E65',
  },
  scoresContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  scoreBox: {
    backgroundColor: '#BBADA0',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    minWidth: 70,
  },
  scoreLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#EEE4DA',
  },
  scoreValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: '#BBADA0',
    borderRadius: 8,
    position: 'relative',
  },
  backgroundCell: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
    backgroundColor: 'rgba(238, 228, 218, 0.35)',
    borderRadius: 4,
  },
  tileContainer: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
  },
  tile: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileText: {
    fontWeight: '700',
  },
  instructions: {
    textAlign: 'center',
    fontSize: 14,
    color: '#776E65',
    marginBottom: 20,
  },
  messageContainer: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  winText: {
    fontSize: 28,
    fontWeight: '600',
    color: '#EDC22E',
  },
  gameOverText: {
    fontSize: 28,
    fontWeight: '600',
    color: '#776E65',
  },
  finalScore: {
    fontSize: 18,
    color: '#776E65',
    marginTop: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayLight: {
    backgroundColor: 'rgba(250, 248, 239, 0.5)',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#BBADA0',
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
    borderLeftColor: '#FFFFFF',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
  },
  playAgainContainer: {
    position: 'absolute',
    bottom: 60,
  },
  playAgainText: {
    fontSize: 16,
    color: '#776E65',
    fontWeight: '500',
  },
});

export default Game2048;
