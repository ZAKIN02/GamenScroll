/**
 * Native Sudoku Game
 *
 * Fill the grid with numbers 1-9 (simplified 4x4 version for mobile)
 * Features: Number pop-in animation, cell glow, completion celebration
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
const GRID_SIZE = 4; // Simplified 4x4 grid
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 60) / GRID_SIZE);
const BOARD_SIZE = CELL_SIZE * GRID_SIZE;

const COLORS = {
  background: '#0D1321',
  cell: '#1E293B',
  cellFixed: '#334155',
  cellSelected: '#3B82F6',
  cellSelectedGlow: '#60A5FA',
  cellError: 'rgba(239,68,68,0.3)',
  cellHighlight: 'rgba(59,130,246,0.2)',
  cellCorrect: 'rgba(34, 197, 94, 0.2)',
  text: '#FFFFFF',
  textFixed: '#94A3B8',
  textInput: '#22D3EE',
  textInputGlow: '#67E8F9',
  textError: '#EF4444',
  textSuccess: '#22C55E',
  border: 'rgba(255,255,255,0.1)',
  borderThick: 'rgba(255,255,255,0.3)',
  numberPad: '#1A1D26',
  numberPadActive: '#3B82F6',
};

type Cell = {
  value: number | null;
  isFixed: boolean;
  isError: boolean;
  isCorrect: boolean;
};

type Grid = Cell[][];

interface SudokuGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Animated Cell Component
const AnimatedCell = ({
  cell,
  row,
  col,
  isSelected,
  isHighlighted,
  onPress,
  isNewlyPlaced,
}: {
  cell: Cell;
  row: number;
  col: number;
  isSelected: boolean;
  isHighlighted: boolean;
  onPress: () => void;
  isNewlyPlaced: boolean;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const glowAnim = useRef(new Animated.Value(0)).current;
  const numberPopAnim = useRef(new Animated.Value(isNewlyPlaced ? 0 : 1)).current;

  // Selection glow pulse
  useEffect(() => {
    if (isSelected) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(glowAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(glowAnim, {
            toValue: 0.5,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      glowAnim.setValue(0);
    }
  }, [isSelected, glowAnim]);

  // Number pop-in animation
  useEffect(() => {
    if (isNewlyPlaced && cell.value !== null) {
      numberPopAnim.setValue(0);
      Animated.spring(numberPopAnim, {
        toValue: 1,
        tension: 200,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [cell.value, isNewlyPlaced, numberPopAnim]);

  // Error shake animation
  useEffect(() => {
    if (cell.isError) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.1, duration: 50, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 0.9, duration: 50, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1.05, duration: 50, useNativeDriver: true }),
        Animated.timing(scaleAnim, { toValue: 1, duration: 50, useNativeDriver: true }),
      ]).start();
    }
  }, [cell.isError, scaleAnim]);

  const getBgColor = () => {
    if (isSelected) return COLORS.cellSelected;
    if (cell.isError) return COLORS.cellError;
    if (cell.isCorrect) return COLORS.cellCorrect;
    if (cell.isFixed) return COLORS.cellFixed;
    if (isHighlighted) return COLORS.cellHighlight;
    return COLORS.cell;
  };

  const getTextColor = () => {
    if (cell.isError) return COLORS.textError;
    if (cell.isFixed) return COLORS.textFixed;
    return COLORS.textInput;
  };

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
      <Animated.View
        style={[
          styles.cell,
          {
            left: col * CELL_SIZE,
            top: row * CELL_SIZE,
            backgroundColor: getBgColor(),
            borderRightWidth: col === 1 ? 2 : 1,
            borderBottomWidth: row === 1 ? 2 : 1,
            shadowColor: isSelected ? COLORS.cellSelectedGlow : 'transparent',
            shadowOpacity: isSelected ? glowAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.5, 1],
            }) : 0,
            shadowRadius: isSelected ? 12 : 0,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Inner glow for selected */}
        {isSelected && (
          <Animated.View
            style={[
              styles.cellInnerGlow,
              {
                opacity: glowAnim.interpolate({
                  inputRange: [0.5, 1],
                  outputRange: [0.3, 0.6],
                }),
              },
            ]}
          />
        )}

        {/* Cell highlight for 3D effect */}
        {!cell.isFixed && !isSelected && (
          <View style={styles.cellHighlightEffect} />
        )}

        {cell.value && (
          <Animated.Text
            style={[
              styles.cellText,
              {
                color: getTextColor(),
                textShadowColor: cell.isError ? COLORS.textError :
                                 !cell.isFixed ? COLORS.textInputGlow : 'transparent',
                textShadowRadius: cell.isError || !cell.isFixed ? 8 : 0,
                transform: [
                  { scale: numberPopAnim },
                  {
                    rotate: numberPopAnim.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: ['-15deg', '5deg', '0deg'],
                    }),
                  },
                ],
                opacity: numberPopAnim,
              },
            ]}
          >
            {cell.value}
          </Animated.Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
};

// Animated Number Button
const NumberButton = ({
  num,
  onPress,
  isActive,
}: {
  num: number | 'X';
  onPress: () => void;
  isActive: boolean;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.9, duration: 50, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 200, friction: 10, useNativeDriver: true }),
    ]).start();
    onPress();
  };

  const isClear = num === 'X';

  return (
    <TouchableOpacity onPress={handlePress} activeOpacity={0.7}>
      <Animated.View
        style={[
          styles.numberButton,
          isClear && styles.clearButton,
          isActive && styles.numberButtonActive,
          { transform: [{ scale: scaleAnim }] },
        ]}
      >
        <Text
          style={[
            styles.numberText,
            isClear && styles.clearText,
            isActive && styles.numberTextActive,
          ]}
        >
          {num}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
};

// Pre-defined puzzles for 4x4 Sudoku
const PUZZLES = [
  {
    puzzle: [
      [1, null, null, 4],
      [null, 4, 1, null],
      [null, 1, 4, null],
      [4, null, null, 1],
    ],
    solution: [
      [1, 2, 3, 4],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
      [4, 3, 2, 1],
    ],
  },
  {
    puzzle: [
      [null, 2, null, 4],
      [4, null, 2, null],
      [null, 4, null, 2],
      [2, null, 4, null],
    ],
    solution: [
      [1, 2, 3, 4],
      [4, 3, 2, 1],
      [3, 4, 1, 2],
      [2, 1, 4, 3],
    ],
  },
  {
    puzzle: [
      [null, null, 3, 1],
      [3, 1, null, null],
      [null, null, 1, 3],
      [1, 3, null, null],
    ],
    solution: [
      [2, 4, 3, 1],
      [3, 1, 4, 2],
      [4, 2, 1, 3],
      [1, 3, 2, 4],
    ],
  },
];

const createGrid = (puzzleIndex: number): { grid: Grid; solution: number[][] } => {
  const { puzzle, solution } = PUZZLES[puzzleIndex];
  const grid: Grid = puzzle.map(row =>
    row.map(value => ({
      value,
      isFixed: value !== null,
      isError: false,
      isCorrect: false,
    }))
  );
  return { grid, solution };
};

const SudokuGame: React.FC<SudokuGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [puzzleIndex] = useState(() => Math.floor(Math.random() * PUZZLES.length));
  const [{ grid, solution }, setGameState] = useState(() => {
    const initial = createGrid(puzzleIndex);
    return { grid: initial.grid, solution: initial.solution };
  });
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(null);
  const [gameOver, setGameOver] = useState(false);
  const [gameWon, setGameWon] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [moves, setMoves] = useState(0);
  const [errors, setErrors] = useState(0);
  const [newlyPlaced, setNewlyPlaced] = useState<string | null>(null);

  // Title animation
  const titleGlow = useRef(new Animated.Value(0)).current;
  const celebrationScale = useRef(new Animated.Value(1)).current;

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

  // Win celebration
  useEffect(() => {
    if (gameWon) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(celebrationScale, {
            toValue: 1.1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(celebrationScale, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [gameWon, celebrationScale]);

  const checkWin = useCallback((newGrid: Grid, sol: number[][]) => {
    for (let row = 0; row < GRID_SIZE; row++) {
      for (let col = 0; col < GRID_SIZE; col++) {
        if (newGrid[row][col].value !== sol[row][col]) {
          return false;
        }
      }
    }
    return true;
  }, []);

  const validateCell = useCallback((newGrid: Grid, row: number, col: number, sol: number[][]): boolean => {
    const value = newGrid[row][col].value;
    if (value === null) return true;
    return value === sol[row][col];
  }, []);

  const handleCellPress = useCallback((row: number, col: number) => {
    if (gameOver || grid[row][col].isFixed) return;

    if (!gameStarted) {
      setGameStarted(true);
    }

    setSelected({ row, col });
  }, [grid, gameOver, gameStarted]);

  const handleNumberPress = useCallback((num: number) => {
    if (!selected || gameOver) return;

    const { row, col } = selected;
    if (grid[row][col].isFixed) return;

    const newGrid = grid.map(r => r.map(c => ({ ...c, isCorrect: false })));
    newGrid[row][col].value = num;

    // Check if correct
    const isCorrect = validateCell(newGrid, row, col, solution);
    newGrid[row][col].isError = !isCorrect;
    newGrid[row][col].isCorrect = isCorrect;

    if (!isCorrect) {
      setErrors(prev => prev + 1);
    }

    setGrid(newGrid);
    setMoves(prev => prev + 1);
    setNewlyPlaced(`${row}-${col}`);

    // Clear newly placed after animation
    setTimeout(() => setNewlyPlaced(null), 400);

    // Calculate score (correct placements)
    let correctCount = 0;
    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        if (!newGrid[r][c].isFixed && newGrid[r][c].value === solution[r][c]) {
          correctCount++;
        }
      }
    }
    onScoreUpdate?.(correctCount * 100);

    // Check win
    if (checkWin(newGrid, solution)) {
      const finalScore = Math.max(0, (correctCount * 100) - (errors * 50));
      setGameWon(true);
      setGameOver(true);
      onGameOver?.(finalScore);
    }
  }, [selected, grid, solution, gameOver, validateCell, checkWin, errors, onScoreUpdate, onGameOver]);

  const handleClear = useCallback(() => {
    if (!selected || gameOver) return;

    const { row, col } = selected;
    if (grid[row][col].isFixed) return;

    const newGrid = grid.map(r => r.map(c => ({ ...c })));
    newGrid[row][col].value = null;
    newGrid[row][col].isError = false;
    newGrid[row][col].isCorrect = false;
    setGrid(newGrid);
  }, [selected, grid, gameOver]);

  const setGrid = (newGrid: Grid) => {
    setGameState(prev => ({ ...prev, grid: newGrid }));
  };

  const resetGame = useCallback(() => {
    const newPuzzleIndex = Math.floor(Math.random() * PUZZLES.length);
    const { grid: newGrid, solution: newSolution } = createGrid(newPuzzleIndex);
    setGameState({ grid: newGrid, solution: newSolution });
    setSelected(null);
    setGameOver(false);
    setGameWon(false);
    setGameStarted(true);
    setMoves(0);
    setErrors(0);
    setNewlyPlaced(null);
  }, []);

  const isHighlighted = (row: number, col: number): boolean => {
    if (!selected) return false;
    return row === selected.row || col === selected.col;
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>MOVES</Text>
          <Text style={styles.statValue}>{moves}</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>ERRORS</Text>
          <Text style={[styles.statValue, errors > 0 && styles.errorValue]}>
            {errors}
          </Text>
        </View>
      </View>

      {/* Board */}
      <View style={styles.board}>
        {grid.map((row, rowIdx) =>
          row.map((cell, colIdx) => (
            <AnimatedCell
              key={`${rowIdx}-${colIdx}`}
              cell={cell}
              row={rowIdx}
              col={colIdx}
              isSelected={selected?.row === rowIdx && selected?.col === colIdx}
              isHighlighted={isHighlighted(rowIdx, colIdx)}
              onPress={() => handleCellPress(rowIdx, colIdx)}
              isNewlyPlaced={newlyPlaced === `${rowIdx}-${colIdx}`}
            />
          ))
        )}
      </View>

      {/* Number pad */}
      <View style={styles.numberPad}>
        {[1, 2, 3, 4].map(num => (
          <NumberButton
            key={num}
            num={num}
            onPress={() => handleNumberPress(num)}
            isActive={selected !== null && grid[selected.row][selected.col].value === num}
          />
        ))}
        <NumberButton num="X" onPress={handleClear} isActive={false} />
      </View>

      {/* Overlay */}
      {(!gameStarted || gameOver) && (
        <TouchableOpacity style={styles.overlay} onPress={resetGame} activeOpacity={1}>
          <Animated.Text
            style={[
              styles.overlayTitle,
              gameWon && {
                color: COLORS.textSuccess,
                textShadowColor: COLORS.textSuccess,
                transform: [{ scale: celebrationScale }],
              },
              !gameOver && !gameStarted && {
                textShadowRadius: titleGlow.interpolate({
                  inputRange: [0, 1],
                  outputRange: [10, 25],
                }),
              },
            ]}
          >
            {gameOver ? (gameWon ? 'COMPLETE!' : 'GAME OVER') : 'SUDOKU'}
          </Animated.Text>
          {gameOver && (
            <View style={styles.statsContainer}>
              <View style={styles.statItem}>
                <Text style={styles.statItemLabel}>Moves</Text>
                <Text style={styles.statItemValue}>{moves}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statItemLabel}>Errors</Text>
                <Text style={[styles.statItemValue, errors > 0 && styles.errorValue]}>
                  {errors}
                </Text>
              </View>
            </View>
          )}
          <Text style={styles.overlayHint}>
            Tap to {gameOver ? 'restart' : 'start'}
          </Text>
          {!gameOver && (
            <View style={styles.instructionBox}>
              <Text style={styles.instructions}>
                Fill the 4x4 grid with 1-4
              </Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* Hint */}
      {gameStarted && !gameOver && moves === 0 && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintText}>Tap a cell, then tap a number</Text>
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
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.text,
    textShadowColor: 'rgba(0, 0, 0, 0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  errorValue: {
    color: COLORS.textError,
    textShadowColor: COLORS.textError,
    textShadowRadius: 8,
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    backgroundColor: 'rgba(255,255,255,0.02)',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: COLORS.borderThick,
  },
  cell: {
    position: 'absolute',
    width: CELL_SIZE - 1,
    height: CELL_SIZE - 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
  cellInnerGlow: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.cellSelectedGlow,
    borderRadius: 2,
  },
  cellHighlightEffect: {
    position: 'absolute',
    top: 2,
    left: 2,
    right: '60%',
    height: '25%',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 2,
  },
  cellText: {
    fontSize: CELL_SIZE * 0.5,
    fontWeight: 'bold',
    textShadowOffset: { width: 0, height: 0 },
  },
  numberPad: {
    flexDirection: 'row',
    marginTop: 30,
    gap: 12,
  },
  numberButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.numberPad,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  numberButtonActive: {
    backgroundColor: COLORS.numberPadActive,
    shadowColor: COLORS.cellSelectedGlow,
    shadowOpacity: 0.8,
    shadowRadius: 8,
  },
  numberText: {
    fontSize: 24,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  numberTextActive: {
    color: COLORS.text,
    textShadowColor: COLORS.text,
    textShadowRadius: 4,
  },
  clearButton: {
    backgroundColor: 'rgba(239,68,68,0.3)',
  },
  clearText: {
    color: COLORS.textError,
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
    marginBottom: 24,
    textShadowColor: COLORS.textInput,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 15,
  },
  statsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 32,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
  },
  statItem: {
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  statItemLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
  },
  statItemValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: COLORS.text,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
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
  instructions: {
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

export default SudokuGame;
