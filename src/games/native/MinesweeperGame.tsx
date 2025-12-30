/**
 * Native Minesweeper Game
 *
 * Tap to reveal cells, long press to flag mines
 * Features: Animated reveal, 3D cells, glowing mines, flag animation
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_SIZE = 9;
const MINE_COUNT = 10;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 40) / GRID_SIZE);
const BOARD_SIZE = CELL_SIZE * GRID_SIZE;

const COLORS = {
  background: '#0D1321',
  hidden: '#3B82F6',
  hiddenDark: '#2563EB',
  revealed: '#1E293B',
  revealedLight: '#334155',
  mine: '#EF4444',
  mineGlow: '#F87171',
  flag: '#F59E0B',
  flagGlow: '#FBBF24',
  text: '#FFFFFF',
  numbers: ['#3B82F6', '#22C55E', '#EF4444', '#8B5CF6', '#F59E0B', '#06B6D4', '#000000', '#6B7280'],
};

type CellState = {
  isMine: boolean;
  isRevealed: boolean;
  isFlagged: boolean;
  adjacentMines: number;
};

type Grid = CellState[][];

interface MinesweeperGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Animated Cell Component
const Cell = ({
  cell,
  row,
  col,
  onPress,
  onLongPress,
  isNewlyRevealed,
}: {
  cell: CellState;
  row: number;
  col: number;
  onPress: () => void;
  onLongPress: () => void;
  isNewlyRevealed: boolean;
}) => {
  const scaleAnim = useRef(new Animated.Value(cell.isRevealed ? 1 : 1)).current;
  const flipAnim = useRef(new Animated.Value(cell.isRevealed ? 1 : 0)).current;
  const flagWiggle = useRef(new Animated.Value(0)).current;
  const mineGlow = useRef(new Animated.Value(0)).current;

  // Animate reveal
  useEffect(() => {
    if (isNewlyRevealed && cell.isRevealed) {
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 0.8,
          duration: 50,
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          tension: 200,
          friction: 10,
          useNativeDriver: true,
        }),
      ]).start();

      Animated.timing(flipAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [cell.isRevealed, isNewlyRevealed, scaleAnim, flipAnim]);

  // Flag wiggle animation
  useEffect(() => {
    if (cell.isFlagged) {
      Animated.sequence([
        Animated.timing(flagWiggle, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(flagWiggle, {
          toValue: -1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(flagWiggle, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [cell.isFlagged, flagWiggle]);

  // Mine glow animation
  useEffect(() => {
    if (cell.isRevealed && cell.isMine) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(mineGlow, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(mineGlow, {
            toValue: 0.5,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [cell.isRevealed, cell.isMine, mineGlow]);

  const flagRotation = flagWiggle.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-10deg', '0deg', '10deg'],
  });

  let content = null;
  let bgColor = COLORS.hidden;
  let shadowColor = COLORS.hidden;
  let shadowRadius = 0;

  if (cell.isRevealed) {
    bgColor = cell.isMine ? COLORS.mine : COLORS.revealed;
    if (cell.isMine) {
      shadowColor = COLORS.mineGlow;
      shadowRadius = 15;
      content = (
        <Animated.View
          style={[
            styles.mine,
            {
              opacity: mineGlow.interpolate({
                inputRange: [0.5, 1],
                outputRange: [0.8, 1],
              }),
            },
          ]}
        >
          <View style={styles.mineCenter} />
          <View style={[styles.mineSpike, styles.mineSpikeTop]} />
          <View style={[styles.mineSpike, styles.mineSpikeRight]} />
          <View style={[styles.mineSpike, styles.mineSpikeBottom]} />
          <View style={[styles.mineSpike, styles.mineSpikeLeft]} />
        </Animated.View>
      );
    } else if (cell.adjacentMines > 0) {
      content = (
        <Text style={[styles.numberText, { color: COLORS.numbers[cell.adjacentMines - 1] }]}>
          {cell.adjacentMines}
        </Text>
      );
    }
  } else if (cell.isFlagged) {
    shadowColor = COLORS.flagGlow;
    shadowRadius = 10;
    content = (
      <Animated.View
        style={[
          styles.flag,
          { transform: [{ rotate: flagRotation }] },
        ]}
      >
        <View style={styles.flagPole} />
        <View style={styles.flagBanner} />
      </Animated.View>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.7}
      delayLongPress={300}
    >
      <Animated.View
        style={[
          styles.cell,
          {
            left: col * CELL_SIZE,
            top: row * CELL_SIZE,
            backgroundColor: bgColor,
            shadowColor: shadowColor,
            shadowOpacity: shadowRadius > 0 ? 0.8 : 0,
            shadowRadius: shadowRadius,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* 3D effect for hidden cells */}
        {!cell.isRevealed && !cell.isFlagged && (
          <>
            <View style={styles.cellHighlight} />
            <View style={styles.cellShadow} />
          </>
        )}
        {/* Revealed cell inner effect */}
        {cell.isRevealed && !cell.isMine && (
          <View style={styles.cellInner} />
        )}
        {content}
      </Animated.View>
    </TouchableOpacity>
  );
};

const createEmptyGrid = (): Grid => {
  return Array(GRID_SIZE).fill(null).map(() =>
    Array(GRID_SIZE).fill(null).map(() => ({
      isMine: false,
      isRevealed: false,
      isFlagged: false,
      adjacentMines: 0,
    }))
  );
};

const placeMines = (grid: Grid, excludeRow: number, excludeCol: number): Grid => {
  const newGrid = grid.map(row => row.map(cell => ({ ...cell })));
  let minesPlaced = 0;

  while (minesPlaced < MINE_COUNT) {
    const row = Math.floor(Math.random() * GRID_SIZE);
    const col = Math.floor(Math.random() * GRID_SIZE);

    // Don't place mine on first click or adjacent cells
    const isExcluded = Math.abs(row - excludeRow) <= 1 && Math.abs(col - excludeCol) <= 1;

    if (!newGrid[row][col].isMine && !isExcluded) {
      newGrid[row][col].isMine = true;
      minesPlaced++;
    }
  }

  // Calculate adjacent mines
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      if (!newGrid[row][col].isMine) {
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = row + dr;
            const nc = col + dc;
            if (nr >= 0 && nr < GRID_SIZE && nc >= 0 && nc < GRID_SIZE) {
              if (newGrid[nr][nc].isMine) count++;
            }
          }
        }
        newGrid[row][col].adjacentMines = count;
      }
    }
  }

  return newGrid;
};

const MinesweeperGame: React.FC<MinesweeperGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [grid, setGrid] = useState<Grid>(createEmptyGrid);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [minesPlaced, setMinesPlaced] = useState(false);
  const [flagCount, setFlagCount] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [newlyRevealed, setNewlyRevealed] = useState<Set<string>>(new Set());

  // Title glow animation
  const titleGlow = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(titleGlow, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        }),
        Animated.timing(titleGlow, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [titleGlow]);

  const checkWin = useCallback((newGrid: Grid, newRevealedCount: number) => {
    const totalCells = GRID_SIZE * GRID_SIZE;
    const safeCells = totalCells - MINE_COUNT;

    if (newRevealedCount === safeCells) {
      setGameWon(true);
      setGameOver(true);
      onGameOver?.(safeCells * 10);
      onScoreUpdate?.(safeCells * 10);
    }
  }, [onGameOver, onScoreUpdate]);

  const revealCell = useCallback((grid: Grid, row: number, col: number): { grid: Grid; revealed: number; revealedCells: Set<string> } => {
    const newGrid = grid.map(r => r.map(c => ({ ...c })));
    let revealed = 0;
    const revealedCells = new Set<string>();

    const reveal = (r: number, c: number) => {
      if (r < 0 || r >= GRID_SIZE || c < 0 || c >= GRID_SIZE) return;
      if (newGrid[r][c].isRevealed || newGrid[r][c].isFlagged) return;

      newGrid[r][c].isRevealed = true;
      revealed++;
      revealedCells.add(`${r}-${c}`);

      if (newGrid[r][c].adjacentMines === 0 && !newGrid[r][c].isMine) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            reveal(r + dr, c + dc);
          }
        }
      }
    };

    reveal(row, col);
    return { grid: newGrid, revealed, revealedCells };
  }, []);

  const handleCellPress = useCallback((row: number, col: number) => {
    if (gameOver || grid[row][col].isRevealed || grid[row][col].isFlagged) return;

    let currentGrid = grid;

    // First click - place mines avoiding this cell
    if (!minesPlaced) {
      currentGrid = placeMines(grid, row, col);
      setMinesPlaced(true);
      setGameStarted(true);
    }

    // Check if mine
    if (currentGrid[row][col].isMine) {
      // Reveal all mines
      const newGrid = currentGrid.map(r => r.map(c => ({
        ...c,
        isRevealed: c.isMine ? true : c.isRevealed,
      })));
      setGrid(newGrid);
      setGameOver(true);
      onGameOver?.(revealedCount * 10);
      return;
    }

    // Reveal cell and flood fill if empty
    const { grid: newGrid, revealed, revealedCells } = revealCell(currentGrid, row, col);
    const newRevealedCount = revealedCount + revealed;
    setGrid(newGrid);
    setRevealedCount(newRevealedCount);
    setNewlyRevealed(revealedCells);
    onScoreUpdate?.(newRevealedCount * 10);
    checkWin(newGrid, newRevealedCount);

    // Clear newly revealed after animation
    setTimeout(() => setNewlyRevealed(new Set()), 300);
  }, [grid, gameOver, minesPlaced, revealedCount, revealCell, checkWin, onGameOver, onScoreUpdate]);

  const handleCellLongPress = useCallback((row: number, col: number) => {
    if (gameOver || grid[row][col].isRevealed) return;

    const newGrid = grid.map(r => r.map(c => ({ ...c })));
    newGrid[row][col].isFlagged = !newGrid[row][col].isFlagged;
    setGrid(newGrid);
    setFlagCount(prev => prev + (newGrid[row][col].isFlagged ? 1 : -1));
  }, [grid, gameOver]);

  const resetGame = useCallback(() => {
    setGrid(createEmptyGrid());
    setGameOver(false);
    setGameWon(false);
    setGameStarted(true);
    setMinesPlaced(false);
    setFlagCount(0);
    setRevealedCount(0);
    setNewlyRevealed(new Set());
  }, []);

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>MINES</Text>
          <View style={styles.mineCounter}>
            <View style={styles.miniMine} />
            <Text style={styles.statValue}>{MINE_COUNT - flagCount}</Text>
          </View>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>SCORE</Text>
          <Text style={styles.statValue}>{revealedCount * 10}</Text>
        </View>
      </View>

      {/* Board */}
      <View style={styles.board}>
        {grid.map((row, rowIdx) =>
          row.map((cell, colIdx) => (
            <Cell
              key={`${rowIdx}-${colIdx}`}
              cell={cell}
              row={rowIdx}
              col={colIdx}
              onPress={() => handleCellPress(rowIdx, colIdx)}
              onLongPress={() => handleCellLongPress(rowIdx, colIdx)}
              isNewlyRevealed={newlyRevealed.has(`${rowIdx}-${colIdx}`)}
            />
          ))
        )}
      </View>

      {/* Overlay */}
      {(!gameStarted || gameOver) && (
        <TouchableOpacity style={styles.overlay} onPress={resetGame} activeOpacity={1}>
          <Animated.Text
            style={[
              styles.overlayTitle,
              gameWon && {
                color: '#22C55E',
                textShadowColor: '#22C55E',
              },
              !gameOver && !gameStarted && {
                textShadowRadius: titleGlow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 25],
                }),
              },
            ]}
          >
            {gameOver ? (gameWon ? 'YOU WIN!' : 'BOOM!') : 'MINESWEEPER'}
          </Animated.Text>
          {gameOver && (
            <Text style={styles.finalScore}>Score: {revealedCount * 10}</Text>
          )}
          <Text style={styles.overlayHint}>
            Tap to {gameOver ? 'restart' : 'start'}
          </Text>
          {!gameOver && (
            <View style={styles.instructionBox}>
              <Text style={styles.instructionText}>
                Tap to reveal • Long press to flag
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* Hint */}
      {gameStarted && !gameOver && revealedCount === 0 && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>Tap to reveal • Long press to flag</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: BOARD_SIZE,
    paddingTop: 60,
    paddingBottom: 20,
  },
  statBox: {
    alignItems: 'center',
    minWidth: 100,
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
  },
  mineCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  miniMine: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: COLORS.mine,
    shadowColor: COLORS.mineGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.text,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 12,
  },
  cell: {
    position: 'absolute',
    width: CELL_SIZE - 2,
    height: CELL_SIZE - 2,
    margin: 1,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  cellHighlight: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: '50%',
    height: '30%',
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 8,
  },
  cellShadow: {
    position: 'absolute',
    bottom: 2,
    left: '30%',
    right: 2,
    height: '30%',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderBottomRightRadius: 4,
  },
  cellInner: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
  },
  numberText: {
    fontSize: CELL_SIZE * 0.5,
    fontWeight: 'bold',
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  mine: {
    width: CELL_SIZE * 0.5,
    height: CELL_SIZE * 0.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mineCenter: {
    width: '70%',
    height: '70%',
    borderRadius: 100,
    backgroundColor: '#1A1D26',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 3,
  },
  mineSpike: {
    position: 'absolute',
    width: 4,
    height: '100%',
    backgroundColor: '#1A1D26',
    borderRadius: 2,
  },
  mineSpikeTop: {
    transform: [{ rotate: '0deg' }],
  },
  mineSpikeRight: {
    transform: [{ rotate: '90deg' }],
  },
  mineSpikeBottom: {
    transform: [{ rotate: '45deg' }],
  },
  mineSpikeLeft: {
    transform: [{ rotate: '-45deg' }],
  },
  flag: {
    width: CELL_SIZE * 0.4,
    height: CELL_SIZE * 0.5,
    alignItems: 'center',
  },
  flagPole: {
    width: 3,
    height: '100%',
    backgroundColor: '#6B7280',
    borderRadius: 1,
  },
  flagBanner: {
    position: 'absolute',
    top: 2,
    left: 3,
    width: CELL_SIZE * 0.25,
    height: CELL_SIZE * 0.2,
    backgroundColor: COLORS.flag,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    shadowColor: COLORS.flagGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTitle: {
    fontSize: 36,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 16,
    textShadowColor: COLORS.hidden,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  finalScore: {
    fontSize: 24,
    color: COLORS.text,
    marginBottom: 32,
  },
  overlayHint: {
    fontSize: 18,
    color: 'rgba(255,255,255,0.7)',
  },
  instructionBox: {
    marginTop: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 8,
  },
  instructionText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },
  hintContainer: {
    position: 'absolute',
    bottom: 80,
  },
  hintText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.5)',
  },
});

export default MinesweeperGame;
