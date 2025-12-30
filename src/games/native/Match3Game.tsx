/**
 * Native Match-3 Game - Neon Crystal Style Optimized
 *
 * Dark gradient background with glowing neon gems, haptics
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptics } from './utils/gameEffects';
import { FloatingPoints } from './components';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = 8;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 32) / GRID_SIZE);
const BOARD_SIZE = CELL_SIZE * GRID_SIZE;

// Neon gem colors
const GEM_COLORS = [
  '#FF0066', // Hot Pink
  '#00FFFF', // Cyan
  '#00FF00', // Lime
  '#FFFF00', // Yellow
  '#FF00FF', // Magenta
  '#FF8000', // Orange
];

type Cell = {
  color: number;
  key: string;
};

type Grid = (Cell | null)[][];

interface Match3GameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const createCell = (): Cell => ({
  color: Math.floor(Math.random() * GEM_COLORS.length),
  key: Math.random().toString(36).substr(2, 9),
});

const createGrid = (): Grid => {
  const grid: Grid = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    grid[row] = [];
    for (let col = 0; col < GRID_SIZE; col++) {
      let cell: Cell;
      do {
        cell = createCell();
      } while (
        (col >= 2 &&
          grid[row][col - 1]?.color === cell.color &&
          grid[row][col - 2]?.color === cell.color) ||
        (row >= 2 &&
          grid[row - 1]?.[col]?.color === cell.color &&
          grid[row - 2]?.[col]?.color === cell.color)
      );
      grid[row][col] = cell;
    }
  }
  return grid;
};

// Neon Gem Component - memoized with enhanced glow
const NeonGem = React.memo(({
  color,
  isSelected,
  onPress,
}: {
  color: number;
  isSelected: boolean;
  onPress: () => void;
}) => {
  const gemColor = GEM_COLORS[color];
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    if (isSelected) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.2, duration: 250, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [isSelected, pulseAnim]);

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(glowAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
        Animated.timing(glowAnim, { toValue: 0.6, duration: 800, useNativeDriver: true }),
      ])
    ).start();
  }, [glowAnim]);

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.8}>
      <Animated.View
        style={[
          styles.gem,
          {
            backgroundColor: gemColor,
            shadowColor: gemColor,
            shadowOpacity: isSelected ? 1 : glowAnim,
            shadowRadius: isSelected ? 18 : 12,
            transform: [{ scale: pulseAnim }],
          },
        ]}
      >
        {/* Inner highlight for 3D effect */}
        <View style={styles.gemHighlight} />
      </Animated.View>
    </TouchableOpacity>
  );
});

interface FloatingPoint {
  id: number;
  points: number;
  x: number;
  y: number;
  color: string;
}

const Match3Game: React.FC<Match3GameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [grid, setGrid] = useState<Grid>(createGrid);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [score, setScore] = useState(0);
  const [moves, setMoves] = useState(30);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [combo, setCombo] = useState(0);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const showPoints = useCallback((points: number, x: number, y: number, color: string) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y, color }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const findMatches = useCallback((g: Grid): { row: number; col: number }[] => {
    const matches: { row: number; col: number }[] = [];
    const matched = new Set<string>();

    // Horizontal matches
    for (let row = 0; row < GRID_SIZE; row++) {
      for (let col = 0; col < GRID_SIZE - 2; col++) {
        const cell = g[row][col];
        if (
          cell &&
          g[row][col + 1]?.color === cell.color &&
          g[row][col + 2]?.color === cell.color
        ) {
          let end = col + 2;
          while (end < GRID_SIZE - 1 && g[row][end + 1]?.color === cell.color) {
            end++;
          }
          for (let c = col; c <= end; c++) {
            const key = `${row},${c}`;
            if (!matched.has(key)) {
              matched.add(key);
              matches.push({ row, col: c });
            }
          }
        }
      }
    }

    // Vertical matches
    for (let col = 0; col < GRID_SIZE; col++) {
      for (let row = 0; row < GRID_SIZE - 2; row++) {
        const cell = g[row][col];
        if (
          cell &&
          g[row + 1]?.[col]?.color === cell.color &&
          g[row + 2]?.[col]?.color === cell.color
        ) {
          let end = row + 2;
          while (end < GRID_SIZE - 1 && g[end + 1]?.[col]?.color === cell.color) {
            end++;
          }
          for (let r = row; r <= end; r++) {
            const key = `${r},${col}`;
            if (!matched.has(key)) {
              matched.add(key);
              matches.push({ row: r, col });
            }
          }
        }
      }
    }

    return matches;
  }, []);

  const removeMatches = useCallback((g: Grid, matches: { row: number; col: number }[]): Grid => {
    const newGrid = g.map(row => [...row]);
    for (const { row, col } of matches) {
      newGrid[row][col] = null;
    }
    return newGrid;
  }, []);

  const dropGems = useCallback((g: Grid): Grid => {
    const newGrid = g.map(row => [...row]);

    for (let col = 0; col < GRID_SIZE; col++) {
      let writeRow = GRID_SIZE - 1;
      for (let row = GRID_SIZE - 1; row >= 0; row--) {
        if (newGrid[row][col]) {
          if (writeRow !== row) {
            newGrid[writeRow][col] = newGrid[row][col];
            newGrid[row][col] = null;
          }
          writeRow--;
        }
      }
      for (let row = writeRow; row >= 0; row--) {
        newGrid[row][col] = createCell();
      }
    }

    return newGrid;
  }, []);

  const processMatches = useCallback(async (g: Grid): Promise<Grid> => {
    let currentGrid = g;
    let currentCombo = 0;

    while (true) {
      const matches = findMatches(currentGrid);
      if (matches.length === 0) break;

      currentCombo++;
      const points = matches.length * 10 * currentCombo;

      // Haptic feedback based on combo
      if (currentCombo >= 3) {
        haptics.success();
      } else if (currentCombo >= 2) {
        haptics.medium();
      } else {
        haptics.light();
      }

      setScore(prev => {
        const newScore = prev + points;
        onScoreUpdate?.(newScore);
        return newScore;
      });
      setCombo(currentCombo);

      // Show floating points at the center of matches
      if (matches.length > 0) {
        const centerMatch = matches[Math.floor(matches.length / 2)];
        const matchedCell = currentGrid[centerMatch.row][centerMatch.col];
        const color = matchedCell ? GEM_COLORS[matchedCell.color] : '#FFFFFF';
        const boardOffset = (SCREEN_WIDTH - CELL_SIZE * GRID_SIZE) / 2;
        showPoints(
          points,
          boardOffset + centerMatch.col * CELL_SIZE + CELL_SIZE / 2,
          200 + centerMatch.row * CELL_SIZE,
          color
        );
      }

      currentGrid = removeMatches(currentGrid, matches);
      setGrid([...currentGrid]);

      await new Promise(resolve => setTimeout(resolve, 200));

      currentGrid = dropGems(currentGrid);
      setGrid([...currentGrid]);

      await new Promise(resolve => setTimeout(resolve, 200));
    }

    setCombo(0);
    return currentGrid;
  }, [findMatches, removeMatches, dropGems, onScoreUpdate, showPoints]);

  const isAdjacent = (pos1: { row: number; col: number }, pos2: { row: number; col: number }): boolean => {
    const rowDiff = Math.abs(pos1.row - pos2.row);
    const colDiff = Math.abs(pos1.col - pos2.col);
    return (rowDiff === 1 && colDiff === 0) || (rowDiff === 0 && colDiff === 1);
  };

  const swapGems = useCallback(async (pos1: { row: number; col: number }, pos2: { row: number; col: number }) => {
    if (isProcessing) return;

    const newGrid = grid.map(row => [...row]);
    const temp = newGrid[pos1.row][pos1.col];
    newGrid[pos1.row][pos1.col] = newGrid[pos2.row][pos2.col];
    newGrid[pos2.row][pos2.col] = temp;

    const matches = findMatches(newGrid);

    if (matches.length > 0) {
      setIsProcessing(true);
      setGrid(newGrid);
      setMoves(prev => prev - 1);

      await new Promise(resolve => setTimeout(resolve, 100));
      const finalGrid = await processMatches(newGrid);
      setGrid(finalGrid);
      setIsProcessing(false);
    }
  }, [grid, findMatches, processMatches, isProcessing]);

  const handleCellPress = useCallback((row: number, col: number) => {
    if (isProcessing || gameOver || !gameStarted) return;

    if (!selected) {
      haptics.light();
      setSelected({ row, col });
    } else {
      if (selected.row === row && selected.col === col) {
        setSelected(null);
      } else if (isAdjacent(selected, { row, col })) {
        swapGems(selected, { row, col });
        setSelected(null);
      } else {
        haptics.light();
        setSelected({ row, col });
      }
    }
  }, [selected, swapGems, isProcessing, gameOver, gameStarted]);

  useEffect(() => {
    if (gameStarted && moves <= 0 && !isProcessing) {
      haptics.warning();
      setGameOver(true);
      setGameStarted(false);
      onGameOver?.(score);
    }
  }, [moves, gameStarted, isProcessing, score, onGameOver]);

  const resetGame = useCallback(() => {
    haptics.medium();
    setGrid(createGrid());
    setScore(0);
    setMoves(30);
    setSelected(null);
    setGameOver(false);
    setGameStarted(true);
    setIsProcessing(false);
    setCombo(0);
    setFloatingPoints([]);
  }, []);

  return (
    <View style={styles.container}>
      {/* Dark blue gradient background */}
      <LinearGradient
        colors={['#0a0020', '#100030', '#0a0020']}
        style={StyleSheet.absoluteFill}
      />

      {/* Score and Moves */}
      <View style={styles.header}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{score}</Text>
          <Text style={styles.statLabel}>SCORE</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={[styles.statValue, moves <= 5 && { color: '#FF0066' }]}>
            {moves}
          </Text>
          <Text style={styles.statLabel}>MOVES</Text>
        </View>
      </View>

      {/* Combo indicator */}
      {combo > 1 && (
        <View style={styles.comboContainer}>
          <Text style={styles.comboText}>{combo}x COMBO!</Text>
        </View>
      )}

      {/* Game Board */}
      <View style={styles.boardContainer}>
        <View style={styles.board}>
          {grid.map((row, rowIdx) =>
            row.map((cell, colIdx) => (
              <View
                key={cell?.key || `${rowIdx}-${colIdx}`}
                style={[
                  styles.cell,
                  {
                    left: colIdx * CELL_SIZE,
                    top: rowIdx * CELL_SIZE,
                  },
                ]}
              >
                {cell && (
                  <NeonGem
                    color={cell.color}
                    isSelected={selected?.row === rowIdx && selected?.col === colIdx}
                    onPress={() => handleCellPress(rowIdx, colIdx)}
                  />
                )}
              </View>
            ))
          )}
        </View>
      </View>

      {/* Floating Points */}
      {floatingPoints.map(fp => (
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
              <Text style={styles.gameOverText}>TIME'S UP!</Text>
              <Text style={styles.finalScore}>Score: {score}</Text>
            </View>
          ) : (
            <Text style={styles.instructionText}>Tap adjacent gems to swap</Text>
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
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  statBox: {
    alignItems: 'center',
    minWidth: 100,
  },
  statValue: {
    fontSize: 40,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 2,
    marginTop: 4,
  },
  comboContainer: {
    position: 'absolute',
    top: 140,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  comboText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#FFFF00',
    textShadowColor: '#FFFF00',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
  },
  cell: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  gem: {
    width: CELL_SIZE - 8,
    height: CELL_SIZE - 8,
    borderRadius: (CELL_SIZE - 8) / 2,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
    overflow: 'hidden',
  },
  gemHighlight: {
    position: 'absolute',
    top: 3,
    left: 3,
    width: (CELL_SIZE - 8) * 0.4,
    height: (CELL_SIZE - 8) * 0.4,
    borderRadius: (CELL_SIZE - 8) * 0.2,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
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
    borderLeftColor: 'rgba(255, 255, 255, 0.8)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  gameOverContainer: {
    marginTop: 24,
    alignItems: 'center',
  },
  gameOverText: {
    fontSize: 28,
    fontWeight: '300',
    color: '#FF0066',
    marginBottom: 8,
  },
  finalScore: {
    fontSize: 20,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '300',
  },
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
  },
});

export default Match3Game;
