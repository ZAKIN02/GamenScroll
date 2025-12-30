/**
 * Native Chess Game - Using react-native-chessboard
 *
 * Professional chessboard with proper piece movement
 */

import React, { useCallback, useRef, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Chessboard, { ChessboardRef } from 'react-native-chessboard';
import { Chess } from 'chess.js';
import { haptics } from './utils/gameEffects';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BOARD_SIZE = Math.min(SCREEN_WIDTH - 40, 380);

interface ChessGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const ChessGame: React.FC<ChessGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const chessboardRef = useRef<ChessboardRef>(null);
  const [game] = useState(() => new Chess());
  const [currentTurn, setCurrentTurn] = useState<'w' | 'b'>('w');
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [moveCount, setMoveCount] = useState(0);

  const handleMove = useCallback((info: { move: { from: string; to: string } }) => {
    try {
      const { from, to } = info.move;
      const move = game.move({ from, to, promotion: 'q' });

      if (move) {
        haptics.medium();
        setMoveCount(prev => prev + 1);
        setCurrentTurn(game.turn());
        onScoreUpdate?.(moveCount + 1);

        // Check game state
        if (game.isGameOver()) {
          setGameOver(true);
          let result = 'Draw';
          let score = 50;

          if (game.isCheckmate()) {
            result = game.turn() === 'w' ? 'Black Wins!' : 'White Wins!';
            score = game.turn() === 'w' ? 0 : 100;
          } else if (game.isStalemate()) {
            result = 'Stalemate';
          } else if (game.isDraw()) {
            result = 'Draw';
          }

          setWinner(result);
          onGameOver?.(score);
        }

        return true;
      }
    } catch (e) {
      // Invalid move
      haptics.error();
    }
    return false;
  }, [game, moveCount, onGameOver, onScoreUpdate]);

  const resetGame = useCallback(() => {
    haptics.medium();
    game.reset();
    chessboardRef.current?.resetBoard();
    setCurrentTurn('w');
    setGameOver(false);
    setGameStarted(true);
    setWinner(null);
    setMoveCount(0);
  }, [game]);

  const startGame = useCallback(() => {
    haptics.light();
    setGameStarted(true);
  }, []);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={StyleSheet.absoluteFill}
      />

      {/* Header with turn indicator */}
      <View style={styles.header}>
        <View style={styles.turnContainer}>
          <View style={[
            styles.turnIndicator,
            currentTurn === 'b' && styles.turnActive
          ]}>
            <View style={[styles.pieceIcon, styles.blackPieceIcon]} />
            <Text style={styles.turnText}>Black</Text>
          </View>

          <Text style={styles.vs}>vs</Text>

          <View style={[
            styles.turnIndicator,
            currentTurn === 'w' && styles.turnActive
          ]}>
            <Text style={styles.turnText}>White</Text>
            <View style={[styles.pieceIcon, styles.whitePieceIcon]} />
          </View>
        </View>

        {game.isCheck() && !gameOver && (
          <Text style={styles.checkText}>CHECK!</Text>
        )}
      </View>

      {/* Chessboard */}
      <View style={styles.boardContainer}>
        <View style={styles.boardWrapper}>
          <Chessboard
            ref={chessboardRef}
            boardSize={BOARD_SIZE}
            gestureEnabled={gameStarted && !gameOver}
            onMove={handleMove}
            colors={{
              black: '#B58863',
              white: '#F0D9B5',
              lastMoveHighlight: 'rgba(255, 255, 0, 0.4)',
              checkmateHighlight: '#FF6B6B',
              promotionPieceButton: '#16213e',
            }}
          />
        </View>
      </View>

      {/* Move counter */}
      <View style={styles.footer}>
        <Text style={styles.moveCount}>Moves: {moveCount}</Text>
      </View>

      {/* Start Overlay */}
      {!gameStarted && (
        <TouchableOpacity
          style={styles.overlay}
          onPress={startGame}
          activeOpacity={1}
        >
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          <Text style={styles.titleText}>CHESS</Text>
          <Text style={styles.instructionText}>Tap to play</Text>
        </TouchableOpacity>
      )}

      {/* Game Over Overlay */}
      {gameOver && (
        <TouchableOpacity
          style={styles.overlay}
          onPress={resetGame}
          activeOpacity={1}
        >
          <Text style={styles.gameOverText}>GAME OVER</Text>
          <Text style={styles.winnerText}>{winner}</Text>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          <Text style={styles.instructionText}>Tap to play again</Text>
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
    paddingTop: 60,
    paddingBottom: 10,
    alignItems: 'center',
  },
  turnContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  turnIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    opacity: 0.5,
  },
  turnActive: {
    opacity: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  pieceIcon: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  blackPieceIcon: {
    backgroundColor: '#333',
    borderWidth: 1,
    borderColor: '#555',
  },
  whitePieceIcon: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ccc',
  },
  turnText: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  vs: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.3)',
  },
  checkText: {
    marginTop: 8,
    fontSize: 18,
    fontWeight: '700',
    color: '#FF6B6B',
  },
  boardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  boardWrapper: {
    borderRadius: 8,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  footer: {
    paddingBottom: 100,
    alignItems: 'center',
  },
  moveCount: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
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
    backgroundColor: 'rgba(255,255,255,0.1)',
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
  titleText: {
    marginTop: 24,
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  gameOverText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FF6B6B',
    marginBottom: 8,
  },
  winnerText: {
    fontSize: 24,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 24,
  },
  instructionText: {
    marginTop: 16,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
});

export default ChessGame;
