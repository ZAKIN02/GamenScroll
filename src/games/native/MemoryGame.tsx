/**
 * Native Memory Game - Card Matching
 *
 * Flip cards to find matching pairs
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
const GRID_SIZE = 4;
const CARD_GAP = 8;
const CARD_SIZE = (SCREEN_WIDTH - 48 - (GRID_SIZE - 1) * CARD_GAP) / GRID_SIZE;

// Card symbols (emojis)
const SYMBOLS = ['🎮', '🎯', '🎨', '🎭', '🎪', '🎢', '🎡', '🎠'];

interface Card {
  id: number;
  symbol: string;
  isFlipped: boolean;
  isMatched: boolean;
}

interface MemoryGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Animated card component
const MemoryCard = React.memo(({
  card,
  onPress,
  disabled,
}: {
  card: Card;
  onPress: () => void;
  disabled: boolean;
}) => {
  const flipAnim = React.useRef(new Animated.Value(card.isFlipped ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(flipAnim, {
      toValue: card.isFlipped || card.isMatched ? 1 : 0,
      friction: 8,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [card.isFlipped, card.isMatched, flipAnim]);

  const frontRotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  const backRotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['180deg', '360deg'],
  });

  const frontOpacity = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 0],
  });

  const backOpacity = flipAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 0, 1],
  });

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || card.isMatched || card.isFlipped}
      activeOpacity={0.9}
    >
      <View style={styles.cardContainer}>
        {/* Front (hidden side) */}
        <Animated.View
          style={[
            styles.card,
            styles.cardFront,
            {
              transform: [{ rotateY: frontRotation }],
              opacity: frontOpacity,
            },
          ]}
        >
          <Text style={styles.cardBackSymbol}>?</Text>
        </Animated.View>
        {/* Back (symbol side) */}
        <Animated.View
          style={[
            styles.card,
            styles.cardBack,
            card.isMatched && styles.cardMatched,
            {
              transform: [{ rotateY: backRotation }],
              opacity: backOpacity,
            },
          ]}
        >
          <Text style={styles.cardSymbol}>{card.symbol}</Text>
        </Animated.View>
      </View>
    </TouchableOpacity>
  );
});

const MemoryGame: React.FC<MemoryGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [cards, setCards] = useState<Card[]>([]);
  const [flippedCards, setFlippedCards] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const initializeGame = useCallback(() => {
    // Create pairs of cards
    const cardSymbols = [...SYMBOLS, ...SYMBOLS];
    const shuffled = cardSymbols
      .map((symbol, index) => ({
        id: index,
        symbol,
        isFlipped: false,
        isMatched: false,
      }))
      .sort(() => Math.random() - 0.5);

    setCards(shuffled);
    setFlippedCards([]);
    setMoves(0);
    setMatchedPairs(0);
    setGameOver(false);
    setIsChecking(false);
  }, []);

  const handleCardPress = useCallback((cardId: number) => {
    if (isChecking || flippedCards.length >= 2) return;

    haptics.light();

    const newCards = cards.map(card =>
      card.id === cardId ? { ...card, isFlipped: true } : card
    );
    setCards(newCards);

    const newFlipped = [...flippedCards, cardId];
    setFlippedCards(newFlipped);

    if (newFlipped.length === 2) {
      setMoves(prev => prev + 1);
      setIsChecking(true);

      const [first, second] = newFlipped;
      const firstCard = newCards.find(c => c.id === first);
      const secondCard = newCards.find(c => c.id === second);

      if (firstCard && secondCard && firstCard.symbol === secondCard.symbol) {
        // Match found!
        haptics.success();
        setTimeout(() => {
          setCards(prev =>
            prev.map(card =>
              card.id === first || card.id === second
                ? { ...card, isMatched: true }
                : card
            )
          );
          setFlippedCards([]);
          setIsChecking(false);
          setMatchedPairs(prev => {
            const newPairs = prev + 1;
            const score = Math.max(0, 1000 - moves * 10);
            onScoreUpdate?.(score);
            if (newPairs === SYMBOLS.length) {
              setGameOver(true);
              onGameOver?.(score);
            }
            return newPairs;
          });
        }, 500);
      } else {
        // No match
        haptics.warning();
        setTimeout(() => {
          setCards(prev =>
            prev.map(card =>
              card.id === first || card.id === second
                ? { ...card, isFlipped: false }
                : card
            )
          );
          setFlippedCards([]);
          setIsChecking(false);
        }, 1000);
      }
    }
  }, [cards, flippedCards, isChecking, moves, onGameOver, onScoreUpdate]);

  const startGame = useCallback(() => {
    haptics.medium();
    initializeGame();
    setGameStarted(true);
  }, [initializeGame]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#1a1a2e', '#16213e', '#0f3460']}
        style={StyleSheet.absoluteFill}
      />

      {/* Stats */}
      <View style={styles.statsContainer}>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{moves}</Text>
          <Text style={styles.statLabel}>Moves</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{matchedPairs}/{SYMBOLS.length}</Text>
          <Text style={styles.statLabel}>Pairs</Text>
        </View>
      </View>

      {/* Game Grid */}
      <View style={styles.gridContainer}>
        <View style={styles.grid}>
          {cards.map(card => (
            <MemoryCard
              key={card.id}
              card={card}
              onPress={() => handleCardPress(card.id)}
              disabled={isChecking}
            />
          ))}
        </View>
      </View>

      {/* Game Over */}
      {gameOver && (
        <View style={styles.resultContainer}>
          <Text style={styles.resultText}>Complete!</Text>
          <Text style={styles.resultSubtext}>in {moves} moves</Text>
        </View>
      )}

      {/* Start/Play Again Overlay */}
      {(!gameStarted || gameOver) && (
        <TouchableOpacity
          style={[styles.overlay, gameOver && styles.overlayTransparent]}
          onPress={startGame}
          activeOpacity={1}
        >
          {!gameStarted && (
            <>
              <View style={styles.playButton}>
                <View style={styles.playIcon} />
              </View>
              <Text style={styles.instructionText}>Match the pairs!</Text>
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
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 60,
    gap: 60,
  },
  statBox: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 36,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 4,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  gridContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grid: {
    width: SCREEN_WIDTH - 32,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    justifyContent: 'center',
  },
  cardContainer: {
    width: CARD_SIZE,
    height: CARD_SIZE,
  },
  card: {
    position: 'absolute',
    width: CARD_SIZE,
    height: CARD_SIZE,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    backfaceVisibility: 'hidden',
  },
  cardFront: {
    backgroundColor: '#3B82F6',
    borderWidth: 2,
    borderColor: '#60A5FA',
  },
  cardBack: {
    backgroundColor: '#1E293B',
    borderWidth: 2,
    borderColor: '#334155',
  },
  cardMatched: {
    backgroundColor: '#059669',
    borderColor: '#10B981',
  },
  cardBackSymbol: {
    fontSize: 32,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.5)',
  },
  cardSymbol: {
    fontSize: 36,
  },
  resultContainer: {
    position: 'absolute',
    bottom: 150,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  resultText: {
    fontSize: 32,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  resultSubtext: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 8,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTransparent: {
    backgroundColor: 'transparent',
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
  playAgainContainer: {
    position: 'absolute',
    bottom: 80,
  },
  playAgainText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
  },
});

export default MemoryGame;
