/**
 * Native Tetris Game - Neon Style Optimized
 *
 * Dark gradient background, glowing neon blocks, haptics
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
const COLS = 10;
const ROWS = 20;
const CELL_SIZE = Math.floor((SCREEN_WIDTH - 40) / COLS);
const BOARD_WIDTH = CELL_SIZE * COLS;
const BOARD_HEIGHT = CELL_SIZE * ROWS;

const COLORS = {
  // Neon tetromino colors
  I: '#00FFFF', // Cyan
  O: '#FFFF00', // Yellow
  T: '#FF00FF', // Magenta
  S: '#00FF00', // Green
  Z: '#FF0000', // Red
  J: '#0000FF', // Blue
  L: '#FF8000', // Orange
};

type TetrominoType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
type Board = (TetrominoType | null)[][];

const TETROMINOES: Record<TetrominoType, number[][][]> = {
  I: [
    [[1, 1, 1, 1]],
    [[1], [1], [1], [1]],
  ],
  O: [[[1, 1], [1, 1]]],
  T: [
    [[0, 1, 0], [1, 1, 1]],
    [[1, 0], [1, 1], [1, 0]],
    [[1, 1, 1], [0, 1, 0]],
    [[0, 1], [1, 1], [0, 1]],
  ],
  S: [
    [[0, 1, 1], [1, 1, 0]],
    [[1, 0], [1, 1], [0, 1]],
  ],
  Z: [
    [[1, 1, 0], [0, 1, 1]],
    [[0, 1], [1, 1], [1, 0]],
  ],
  J: [
    [[1, 0, 0], [1, 1, 1]],
    [[1, 1], [1, 0], [1, 0]],
    [[1, 1, 1], [0, 0, 1]],
    [[0, 1], [0, 1], [1, 1]],
  ],
  L: [
    [[0, 0, 1], [1, 1, 1]],
    [[1, 0], [1, 0], [1, 1]],
    [[1, 1, 1], [1, 0, 0]],
    [[1, 1], [0, 1], [0, 1]],
  ],
};

const TETROMINO_TYPES: TetrominoType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

interface Piece {
  type: TetrominoType;
  rotation: number;
  x: number;
  y: number;
}

interface TetrisGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const createEmptyBoard = (): Board =>
  Array(ROWS).fill(null).map(() => Array(COLS).fill(null));

// Glowing neon block with 3D effect - memoized
const NeonBlock = React.memo(({ type }: { type: TetrominoType }) => {
  const color = COLORS[type];

  return (
    <View
      style={[
        styles.block,
        {
          backgroundColor: color,
          shadowColor: color,
        },
      ]}
    >
      {/* Top highlight for 3D effect */}
      <View style={styles.blockHighlight} />
      {/* Bottom shadow for depth */}
      <View style={styles.blockShadow} />
    </View>
  );
});

interface FloatingPoint {
  id: number;
  points: number;
  x: number;
  y: number;
}

const TetrisGame: React.FC<TetrisGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [board, setBoard] = useState<Board>(createEmptyBoard);
  const [currentPiece, setCurrentPiece] = useState<Piece | null>(null);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);
  const [lines, setLines] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [flashLines, setFlashLines] = useState<number[]>([]);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const flashAnim = useRef(new Animated.Value(0)).current;

  // Use refs for game state to avoid stale closures
  const boardRef = useRef<Board>(createEmptyBoard());
  const currentPieceRef = useRef<Piece | null>(null);
  const scoreRef = useRef(0);
  const levelRef = useRef(1);
  const linesRef = useRef(0);
  const gameOverRef = useRef(false);

  const showPoints = useCallback((points: number, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const triggerFlash = useCallback((lineIndices: number[]) => {
    setFlashLines(lineIndices);
    Animated.sequence([
      Animated.timing(flashAnim, { toValue: 1, duration: 100, useNativeDriver: false }),
      Animated.timing(flashAnim, { toValue: 0, duration: 100, useNativeDriver: false }),
    ]).start(() => setFlashLines([]));
  }, [flashAnim]);

  // Memoized grid cells for performance
  const gridCells = useMemo(() => (
    Array.from({ length: ROWS }).map((_, rowIdx) =>
      Array.from({ length: COLS }).map((__, colIdx) => (
        <View
          key={`grid-${rowIdx}-${colIdx}`}
          style={[
            styles.gridCell,
            {
              left: colIdx * CELL_SIZE,
              top: rowIdx * CELL_SIZE,
            },
          ]}
        />
      ))
    )
  ), []);

  const getRandomPiece = useCallback((): Piece => {
    const type = TETROMINO_TYPES[Math.floor(Math.random() * TETROMINO_TYPES.length)];
    const shape = TETROMINOES[type][0];
    return {
      type,
      rotation: 0,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0,
    };
  }, []);

  const getShape = (piece: Piece): number[][] => {
    const shapes = TETROMINOES[piece.type];
    return shapes[piece.rotation % shapes.length];
  };

  const isValidMove = useCallback((piece: Piece, boardState: Board): boolean => {
    const shape = getShape(piece);
    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col]) {
          const newX = piece.x + col;
          const newY = piece.y + row;
          if (newX < 0 || newX >= COLS || newY >= ROWS) return false;
          if (newY >= 0 && boardState[newY][newX]) return false;
        }
      }
    }
    return true;
  }, []);

  const placePiece = useCallback((piece: Piece, boardState: Board): Board => {
    const newBoard = boardState.map(row => [...row]);
    const shape = getShape(piece);
    for (let row = 0; row < shape.length; row++) {
      for (let col = 0; col < shape[row].length; col++) {
        if (shape[row][col]) {
          const y = piece.y + row;
          const x = piece.x + col;
          if (y >= 0) newBoard[y][x] = piece.type;
        }
      }
    }
    return newBoard;
  }, []);

  const clearLines = useCallback((boardState: Board): { board: Board; cleared: number; clearedRows: number[] } => {
    const clearedRows: number[] = [];
    boardState.forEach((row, idx) => {
      if (row.every(cell => cell !== null)) {
        clearedRows.push(idx);
      }
    });

    const newBoard = boardState.filter(row => row.some(cell => !cell));
    const cleared = ROWS - newBoard.length;
    while (newBoard.length < ROWS) {
      newBoard.unshift(Array(COLS).fill(null));
    }
    return { board: newBoard, cleared, clearedRows };
  }, []);

  const moveDown = useCallback(() => {
    if (!currentPieceRef.current || gameOverRef.current) return;

    const piece = currentPieceRef.current;
    const boardState = boardRef.current;
    const newPiece = { ...piece, y: piece.y + 1 };

    if (isValidMove(newPiece, boardState)) {
      currentPieceRef.current = newPiece;
      setCurrentPiece(newPiece);
    } else {
      haptics.light(); // Piece landed
      const newBoard = placePiece(piece, boardState);
      const { board: clearedBoard, cleared, clearedRows } = clearLines(newBoard);

      if (cleared > 0) {
        triggerFlash(clearedRows);
        const points = [0, 100, 300, 500, 800][cleared] * levelRef.current;
        const newScore = scoreRef.current + points;
        const newLines = linesRef.current + cleared;
        const newLevel = Math.floor(newLines / 10) + 1;

        // Haptic feedback based on lines cleared
        if (cleared === 4) {
          haptics.success(); // Tetris!
        } else if (cleared >= 2) {
          haptics.medium();
        } else {
          haptics.light();
        }

        // Show floating points at center of board
        const boardLeft = (SCREEN_WIDTH - BOARD_WIDTH) / 2;
        showPoints(points, boardLeft + BOARD_WIDTH / 2, 200);

        scoreRef.current = newScore;
        linesRef.current = newLines;
        levelRef.current = newLevel;

        setScore(newScore);
        setLines(newLines);
        setLevel(newLevel);
        onScoreUpdate?.(newScore);
      }

      boardRef.current = clearedBoard;
      setBoard(clearedBoard);

      const nextPiece = getRandomPiece();
      if (!isValidMove(nextPiece, clearedBoard)) {
        gameOverRef.current = true;
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        onGameOver?.(scoreRef.current);
      } else {
        currentPieceRef.current = nextPiece;
        setCurrentPiece(nextPiece);
      }
    }
  }, [isValidMove, placePiece, clearLines, getRandomPiece, onScoreUpdate, onGameOver, triggerFlash, showPoints]);

  const moveHorizontal = useCallback((dir: number) => {
    if (!currentPieceRef.current || gameOverRef.current) return;
    const piece = currentPieceRef.current;
    const newPiece = { ...piece, x: piece.x + dir };
    if (isValidMove(newPiece, boardRef.current)) {
      haptics.light();
      currentPieceRef.current = newPiece;
      setCurrentPiece(newPiece);
    }
  }, [isValidMove]);

  const rotate = useCallback(() => {
    if (!currentPieceRef.current || gameOverRef.current) return;
    const piece = currentPieceRef.current;
    const shapes = TETROMINOES[piece.type];
    const newRotation = (piece.rotation + 1) % shapes.length;
    const newPiece = { ...piece, rotation: newRotation };
    if (isValidMove(newPiece, boardRef.current)) {
      haptics.light();
      currentPieceRef.current = newPiece;
      setCurrentPiece(newPiece);
    }
  }, [isValidMove]);

  const hardDrop = useCallback(() => {
    if (!currentPieceRef.current || gameOverRef.current) return;
    haptics.medium();
    let newPiece = { ...currentPieceRef.current };
    while (isValidMove({ ...newPiece, y: newPiece.y + 1 }, boardRef.current)) {
      newPiece.y++;
    }
    currentPieceRef.current = newPiece;
    setCurrentPiece(newPiece);
    // Trigger immediate move down to place the piece
    setTimeout(moveDown, 50);
  }, [isValidMove, moveDown]);

  const resetGame = useCallback(() => {
    haptics.medium();

    // Reset refs
    const newBoard = createEmptyBoard();
    const newPiece = getRandomPiece();
    boardRef.current = newBoard;
    currentPieceRef.current = newPiece;
    scoreRef.current = 0;
    levelRef.current = 1;
    linesRef.current = 0;
    gameOverRef.current = false;

    // Reset state
    setBoard(newBoard);
    setCurrentPiece(newPiece);
    setScore(0);
    setLevel(1);
    setLines(0);
    setGameOver(false);
    setGameStarted(true);
    setFlashLines([]);
    setFloatingPoints([]);
  }, [getRandomPiece]);

  // Game loop using requestAnimationFrame for smoother updates
  useEffect(() => {
    if (gameStarted && !gameOver) {
      let animationId: number;
      let lastTime = performance.now();

      const tick = (currentTime: number) => {
        if (gameOverRef.current) return;

        const speed = Math.max(100, 500 - (levelRef.current - 1) * 50);
        const elapsed = currentTime - lastTime;

        if (elapsed >= speed) {
          moveDown();
          lastTime = currentTime;
        }

        animationId = requestAnimationFrame(tick);
      };

      animationId = requestAnimationFrame(tick);

      return () => {
        cancelAnimationFrame(animationId);
      };
    }
  }, [gameStarted, gameOver, moveDown]);

  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const minSwipe = 30;

        if (Math.abs(dx) < minSwipe && Math.abs(dy) < minSwipe) {
          rotate();
          return;
        }

        if (Math.abs(dx) > Math.abs(dy)) {
          if (dx > minSwipe) moveHorizontal(1);
          else if (dx < -minSwipe) moveHorizontal(-1);
        } else {
          if (dy > minSwipe) hardDrop();
        }
      },
    }),
  [rotate, moveHorizontal, hardDrop]);

  const renderBoard = () => {
    const displayBoard = board.map(row => [...row]);
    if (currentPiece) {
      const shape = getShape(currentPiece);
      for (let row = 0; row < shape.length; row++) {
        for (let col = 0; col < shape[row].length; col++) {
          if (shape[row][col]) {
            const y = currentPiece.y + row;
            const x = currentPiece.x + col;
            if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
              displayBoard[y][x] = currentPiece.type;
            }
          }
        }
      }
    }
    return displayBoard;
  };

  const displayBoard = renderBoard();

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Dark purple gradient background */}
      <LinearGradient
        colors={['#0a0015', '#1a0a30', '#0f0520']}
        style={StyleSheet.absoluteFill}
      />

      {/* Score display at top */}
      <View style={styles.scoreContainer}>
        <Text style={styles.score}>{score}</Text>
        <View style={styles.statsRow}>
          <Text style={styles.statText}>LVL {level}</Text>
          <Text style={styles.statDivider}>|</Text>
          <Text style={styles.statText}>LINES {lines}</Text>
        </View>
      </View>

      {/* Game board */}
      <View style={styles.boardContainer}>
        <View style={styles.board}>
          {/* Grid lines - memoized */}
          {gridCells}

          {/* Blocks */}
          {displayBoard.map((row, rowIdx) =>
            row.map((cell, colIdx) => {
              if (!cell) return null;
              const isFlashing = flashLines.includes(rowIdx);
              return (
                <View
                  key={`block-${rowIdx}-${colIdx}`}
                  style={[
                    styles.cellContainer,
                    {
                      left: colIdx * CELL_SIZE,
                      top: rowIdx * CELL_SIZE,
                    },
                    isFlashing && styles.flashingCell,
                  ]}
                >
                  <NeonBlock type={cell} />
                </View>
              );
            })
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
          color="#00FFFF"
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
              <Text style={styles.gameOverText}>GAME OVER</Text>
              <Text style={styles.finalScore}>Score: {score}</Text>
            </View>
          ) : (
            <Text style={styles.instructionText}>Swipe to move | Tap to rotate</Text>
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
  scoreContainer: {
    position: 'absolute',
    top: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  score: {
    fontSize: 56,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
  },
  statText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 2,
  },
  statDivider: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.3)',
    marginHorizontal: 12,
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  board: {
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
  },
  gridCell: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
    borderWidth: 0.5,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  cellContainer: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
    padding: 1,
  },
  block: {
    flex: 1,
    borderRadius: 3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 8,
    elevation: 6,
    overflow: 'hidden',
  },
  blockHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '30%',
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  blockShadow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '20%',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  flashingCell: {
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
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
    color: '#FF00FF',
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

export default TetrisGame;
