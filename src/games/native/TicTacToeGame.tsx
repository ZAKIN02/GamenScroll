/**
 * Native Tic Tac Toe Game - Minimalist Neon Style
 *
 * Clean X vs O with AI opponent
 */

import React, { useCallback, useEffect, useState } from 'react';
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

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 80, 320);
const CELL_SIZE = BOARD_SIZE / 3;

type CellValue = 'X' | 'O' | null;
type Board = CellValue[];

interface TicTacToeGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Rows
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Columns
  [0, 4, 8], [2, 4, 6], // Diagonals
];

const checkWinner = (board: Board): { winner: CellValue; line: number[] | null } => {
  for (const combo of WINNING_COMBINATIONS) {
    const [a, b, c] = combo;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: combo };
    }
  }
  return { winner: null, line: null };
};

const isBoardFull = (board: Board): boolean => {
  return board.every(cell => cell !== null);
};

// Simple AI - tries to win, block, or pick best spot
const getAIMove = (board: Board): number => {
  // Try to win
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      const testBoard = [...board];
      testBoard[i] = 'O';
      if (checkWinner(testBoard).winner === 'O') return i;
    }
  }

  // Block player
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      const testBoard = [...board];
      testBoard[i] = 'X';
      if (checkWinner(testBoard).winner === 'X') return i;
    }
  }

  // Take center
  if (!board[4]) return 4;

  // Take corner
  const corners = [0, 2, 6, 8];
  const availableCorners = corners.filter(i => !board[i]);
  if (availableCorners.length > 0) {
    return availableCorners[Math.floor(Math.random() * availableCorners.length)];
  }

  // Take any available
  const available = board.map((cell, i) => cell === null ? i : -1).filter(i => i !== -1);
  return available[Math.floor(Math.random() * available.length)];
};

// Animated X component
const AnimatedX = React.memo(({ size }: { size: number }) => {
  const anim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      friction: 4,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  return (
    <Animated.View style={[styles.markContainer, { transform: [{ scale: anim }] }]}>
      <View style={[styles.xLine1, { width: size * 0.7 }]} />
      <View style={[styles.xLine2, { width: size * 0.7 }]} />
    </Animated.View>
  );
});

// Animated O component
const AnimatedO = React.memo(({ size }: { size: number }) => {
  const anim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.spring(anim, {
      toValue: 1,
      friction: 4,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [anim]);

  return (
    <Animated.View
      style={[
        styles.oCircle,
        {
          width: size * 0.6,
          height: size * 0.6,
          borderRadius: size * 0.3,
          transform: [{ scale: anim }],
        },
      ]}
    />
  );
});

const TicTacToeGame: React.FC<TicTacToeGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [board, setBoard] = useState<Board>(Array(9).fill(null));
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [scoreX, setScoreX] = useState(0);
  const [scoreO, setScoreO] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [winner, setWinner] = useState<CellValue>(null);
  const [winningLine, setWinningLine] = useState<number[] | null>(null);

  // AI move
  useEffect(() => {
    if (!gameStarted || gameOver || isPlayerTurn) return;

    const timer = setTimeout(() => {
      const aiMove = getAIMove(board);
      if (aiMove !== undefined && aiMove >= 0) {
        makeMove(aiMove, 'O');
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [isPlayerTurn, gameStarted, gameOver, board]);

  const makeMove = useCallback((index: number, player: CellValue) => {
    if (board[index] || gameOver) return;

    haptics.light();
    const newBoard = [...board];
    newBoard[index] = player;
    setBoard(newBoard);

    const result = checkWinner(newBoard);
    if (result.winner) {
      haptics.success();
      setWinner(result.winner);
      setWinningLine(result.line);
      setGameOver(true);
      if (result.winner === 'X') {
        setScoreX(prev => prev + 1);
        onScoreUpdate?.(scoreX + 1);
      } else {
        setScoreO(prev => prev + 1);
      }
      onGameOver?.(result.winner === 'X' ? 100 : 0);
    } else if (isBoardFull(newBoard)) {
      haptics.warning();
      setGameOver(true);
      onGameOver?.(50);
    } else {
      setIsPlayerTurn(player === 'O');
    }
  }, [board, gameOver, scoreX, onScoreUpdate, onGameOver]);

  const handleCellPress = useCallback((index: number) => {
    if (!gameStarted || !isPlayerTurn || board[index] || gameOver) return;
    makeMove(index, 'X');
  }, [gameStarted, isPlayerTurn, board, gameOver, makeMove]);

  const resetGame = useCallback(() => {
    haptics.medium();
    setBoard(Array(9).fill(null));
    setIsPlayerTurn(true);
    setGameOver(false);
    setGameStarted(true);
    setWinner(null);
    setWinningLine(null);
  }, []);

  const resetAll = useCallback(() => {
    resetGame();
    setScoreX(0);
    setScoreO(0);
  }, [resetGame]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#0a0a0f', '#12121a', '#0a0a0f']}
        style={StyleSheet.absoluteFill}
      />

      {/* Score display */}
      <View style={styles.scoreContainer}>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreValue}>{scoreX}</Text>
          <Text style={styles.scoreLabel}>X</Text>
        </View>
        <View style={styles.scoreBox}>
          <Text style={styles.scoreValue}>{scoreO}</Text>
          <Text style={styles.scoreLabel}>O</Text>
        </View>
      </View>

      {/* Turn indicator */}
      {gameStarted && !gameOver && (
        <Text style={styles.turnText}>
          {isPlayerTurn ? "X's Turn" : "O's Turn"}
        </Text>
      )}

      {/* Game Board */}
      <View style={styles.boardContainer}>
        <View style={styles.board}>
          {/* Grid lines */}
          <View style={[styles.gridLineH, { top: CELL_SIZE }]} />
          <View style={[styles.gridLineH, { top: CELL_SIZE * 2 }]} />
          <View style={[styles.gridLineV, { left: CELL_SIZE }]} />
          <View style={[styles.gridLineV, { left: CELL_SIZE * 2 }]} />

          {/* Cells */}
          {board.map((cell, index) => {
            const isWinningCell = winningLine?.includes(index);
            return (
              <TouchableOpacity
                key={index}
                style={[
                  styles.cell,
                  isWinningCell && styles.winningCell,
                ]}
                onPress={() => handleCellPress(index)}
                activeOpacity={0.8}
              >
                {cell === 'X' && <AnimatedX size={CELL_SIZE} />}
                {cell === 'O' && <AnimatedO size={CELL_SIZE} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Result display */}
      {gameOver && (
        <TouchableOpacity style={styles.resultOverlay} onPress={resetGame} activeOpacity={0.9}>
          <Text style={styles.resultText}>
            {winner ? `${winner} Wins!` : "Draw!"}
          </Text>
          <Text style={styles.playAgainText}>Tap to play again</Text>
        </TouchableOpacity>
      )}

      {/* Start Overlay */}
      {!gameStarted && (
        <TouchableOpacity style={styles.overlay} onPress={resetAll} activeOpacity={1}>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          <Text style={styles.instructionText}>X vs O strategy game</Text>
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
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 60,
  },
  scoreBox: {
    alignItems: 'center',
  },
  scoreValue: {
    fontSize: 48,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  scoreLabel: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 4,
    letterSpacing: 2,
  },
  turnText: {
    textAlign: 'center',
    fontSize: 18,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 20,
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  board: {
    width: BOARD_SIZE,
    height: BOARD_SIZE,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  gridLineH: {
    position: 'absolute',
    left: 10,
    right: 10,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  gridLineV: {
    position: 'absolute',
    top: 10,
    bottom: 10,
    width: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
  },
  cell: {
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  winningCell: {
    backgroundColor: 'rgba(16, 185, 129, 0.2)',
  },
  markContainer: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  xLine1: {
    position: 'absolute',
    height: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  xLine2: {
    position: 'absolute',
    height: 6,
    backgroundColor: '#FFFFFF',
    borderRadius: 3,
    transform: [{ rotate: '-45deg' }],
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  oCircle: {
    borderWidth: 6,
    borderColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 10,
  },
  resultOverlay: {
    position: 'absolute',
    bottom: 100,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  resultText: {
    fontSize: 32,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  playAgainText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 10,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.4)',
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
    borderLeftColor: 'rgba(255,255,255,0.9)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
});

export default TicTacToeGame;
