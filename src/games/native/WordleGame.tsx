/**
 * Native Wordle Game - Clean Modern Style
 *
 * Guess the 5-letter word in 6 tries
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

// Simple word list for the game
const WORDS = [
  'APPLE', 'BEACH', 'CRANE', 'DREAM', 'EAGLE',
  'FLAME', 'GRAPE', 'HEART', 'IMAGE', 'JOKER',
  'KNIFE', 'LEMON', 'MAGIC', 'NIGHT', 'OCEAN',
  'PIANO', 'QUEEN', 'RIVER', 'STORM', 'TIGER',
  'ULTRA', 'VIVID', 'WATER', 'XENON', 'YOUTH',
  'ZEBRA', 'ABOUT', 'BRAIN', 'CLIMB', 'DANCE',
  'EARTH', 'FROST', 'GLASS', 'HONEY', 'IVORY',
  'JELLY', 'KARMA', 'LIGHT', 'MONEY', 'NOBLE',
  'OLIVE', 'PEARL', 'QUEST', 'ROYAL', 'SHINE',
  'TRUTH', 'UNITY', 'VOICE', 'WORLD', 'YOUNG',
];

type LetterStatus = 'correct' | 'present' | 'absent' | 'empty';

interface LetterTile {
  letter: string;
  status: LetterStatus;
}

interface WordleGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

const KEYBOARD_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

// Animated tile component
const Tile = React.memo(({ tile, delay }: { tile: LetterTile; delay: number }) => {
  const flipAnim = React.useRef(new Animated.Value(0)).current;
  const [showBack, setShowBack] = useState(false);

  useEffect(() => {
    if (tile.status !== 'empty' && tile.letter) {
      setTimeout(() => {
        Animated.timing(flipAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
        setTimeout(() => setShowBack(true), 150);
      }, delay);
    }
  }, [tile.status, tile.letter, delay, flipAnim]);

  const frontRotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  const backRotation = flipAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-90deg', '0deg'],
  });

  const getBackgroundColor = () => {
    switch (tile.status) {
      case 'correct': return '#538D4E';
      case 'present': return '#B59F3B';
      case 'absent': return '#3A3A3C';
      default: return 'transparent';
    }
  };

  if (tile.status === 'empty' || !showBack) {
    return (
      <Animated.View
        style={[
          styles.tile,
          tile.letter ? styles.tileFilled : styles.tileEmpty,
          { transform: [{ rotateX: frontRotation }] },
        ]}
      >
        <Text style={styles.tileLetter}>{tile.letter}</Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View
      style={[
        styles.tile,
        { backgroundColor: getBackgroundColor(), transform: [{ rotateX: backRotation }] },
      ]}
    >
      <Text style={styles.tileLetter}>{tile.letter}</Text>
    </Animated.View>
  );
});

// Keyboard key component
const KeyboardKey = React.memo(({
  keyValue,
  status,
  onPress,
}: {
  keyValue: string;
  status: LetterStatus;
  onPress: (key: string) => void;
}) => {
  const isSpecial = keyValue === 'ENTER' || keyValue === 'DEL';

  const getBackgroundColor = () => {
    switch (status) {
      case 'correct': return '#538D4E';
      case 'present': return '#B59F3B';
      case 'absent': return '#3A3A3C';
      default: return '#818384';
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.key,
        isSpecial && styles.keyWide,
        { backgroundColor: getBackgroundColor() },
      ]}
      onPress={() => onPress(keyValue)}
      activeOpacity={0.7}
    >
      <Text style={[styles.keyText, isSpecial && styles.keyTextSmall]}>
        {keyValue === 'DEL' ? '⌫' : keyValue}
      </Text>
    </TouchableOpacity>
  );
});

const WordleGame: React.FC<WordleGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [targetWord, setTargetWord] = useState('');
  const [guesses, setGuesses] = useState<LetterTile[][]>([]);
  const [currentGuess, setCurrentGuess] = useState('');
  const [currentRow, setCurrentRow] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [won, setWon] = useState(false);
  const [keyboardStatus, setKeyboardStatus] = useState<Record<string, LetterStatus>>({});
  const [shake, setShake] = useState(false);

  const shakeAnim = React.useRef(new Animated.Value(0)).current;

  const initializeGame = useCallback(() => {
    const word = WORDS[Math.floor(Math.random() * WORDS.length)];
    setTargetWord(word);

    const emptyGrid: LetterTile[][] = Array(6).fill(null).map(() =>
      Array(5).fill(null).map(() => ({ letter: '', status: 'empty' as LetterStatus }))
    );
    setGuesses(emptyGrid);
    setCurrentGuess('');
    setCurrentRow(0);
    setGameOver(false);
    setWon(false);
    setKeyboardStatus({});
  }, []);

  const triggerShake = useCallback(() => {
    setShake(true);
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start(() => setShake(false));
  }, [shakeAnim]);

  const submitGuess = useCallback(() => {
    if (currentGuess.length !== 5) {
      haptics.warning();
      triggerShake();
      return;
    }

    haptics.light();

    const newGuesses = [...guesses];
    const newKeyboardStatus = { ...keyboardStatus };
    const targetLetters = targetWord.split('');
    const guessLetters = currentGuess.split('');

    // First pass: mark correct letters
    const result: LetterTile[] = guessLetters.map((letter, i) => {
      if (letter === targetLetters[i]) {
        targetLetters[i] = '';
        newKeyboardStatus[letter] = 'correct';
        return { letter, status: 'correct' as LetterStatus };
      }
      return { letter, status: 'empty' as LetterStatus };
    });

    // Second pass: mark present/absent
    result.forEach((tile, i) => {
      if (tile.status === 'empty') {
        const letter = tile.letter;
        const targetIndex = targetLetters.indexOf(letter);
        if (targetIndex !== -1) {
          targetLetters[targetIndex] = '';
          tile.status = 'present';
          if (newKeyboardStatus[letter] !== 'correct') {
            newKeyboardStatus[letter] = 'present';
          }
        } else {
          tile.status = 'absent';
          if (!newKeyboardStatus[letter]) {
            newKeyboardStatus[letter] = 'absent';
          }
        }
      }
    });

    newGuesses[currentRow] = result;
    setGuesses(newGuesses);
    setKeyboardStatus(newKeyboardStatus);

    // Check win/lose
    if (currentGuess === targetWord) {
      haptics.success();
      setWon(true);
      setGameOver(true);
      const score = (6 - currentRow) * 100;
      onScoreUpdate?.(score);
      onGameOver?.(score);
    } else if (currentRow === 5) {
      haptics.error();
      setGameOver(true);
      onGameOver?.(0);
    } else {
      setCurrentRow(prev => prev + 1);
      setCurrentGuess('');
    }
  }, [currentGuess, currentRow, guesses, keyboardStatus, targetWord, triggerShake, onGameOver, onScoreUpdate]);

  const handleKeyPress = useCallback((key: string) => {
    if (gameOver) return;

    if (key === 'ENTER') {
      submitGuess();
    } else if (key === 'DEL') {
      setCurrentGuess(prev => prev.slice(0, -1));
      haptics.light();
    } else if (currentGuess.length < 5) {
      setCurrentGuess(prev => prev + key);
      haptics.light();
    }
  }, [gameOver, currentGuess, submitGuess]);

  // Update current row display
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    const newGuesses = [...guesses];
    const currentRowTiles = currentGuess.split('').map(letter => ({
      letter,
      status: 'empty' as LetterStatus,
    }));

    while (currentRowTiles.length < 5) {
      currentRowTiles.push({ letter: '', status: 'empty' as LetterStatus });
    }

    newGuesses[currentRow] = currentRowTiles;
    setGuesses(newGuesses);
  }, [currentGuess, currentRow, gameStarted, gameOver]);

  const startGame = useCallback(() => {
    haptics.medium();
    initializeGame();
    setGameStarted(true);
  }, [initializeGame]);

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={['#121213', '#1a1a1b', '#121213']}
        style={StyleSheet.absoluteFill}
      />

      {/* Title */}
      <View style={styles.header}>
        <Text style={styles.title}>WORDLE</Text>
      </View>

      {/* Game Board */}
      <Animated.View
        style={[
          styles.boardContainer,
          shake && { transform: [{ translateX: shakeAnim }] },
        ]}
      >
        {guesses.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.row}>
            {row.map((tile, tileIdx) => (
              <Tile
                key={`${rowIdx}-${tileIdx}`}
                tile={tile}
                delay={tileIdx * 100}
              />
            ))}
          </View>
        ))}
      </Animated.View>

      {/* Result message */}
      {gameOver && (
        <View style={styles.resultContainer}>
          <Text style={styles.resultText}>
            {won ? `Nice! You got it in ${currentRow + 1}!` : `The word was ${targetWord}`}
          </Text>
        </View>
      )}

      {/* Keyboard */}
      <View style={styles.keyboard}>
        {KEYBOARD_ROWS.map((row, rowIdx) => (
          <View key={rowIdx} style={styles.keyboardRow}>
            {row.map(key => (
              <KeyboardKey
                key={key}
                keyValue={key}
                status={keyboardStatus[key] || 'empty'}
                onPress={handleKeyPress}
              />
            ))}
          </View>
        ))}
      </View>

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
              <Text style={styles.instructionText}>Guess the 5-letter word</Text>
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

const TILE_SIZE = Math.min((SCREEN_WIDTH - 60) / 5, 62);
const KEY_HEIGHT = 58;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingTop: 50,
    paddingBottom: 10,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#3a3a3c',
  },
  title: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  boardContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  row: {
    flexDirection: 'row',
    gap: 5,
    marginBottom: 5,
  },
  tile: {
    width: TILE_SIZE,
    height: TILE_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#3a3a3c',
  },
  tileEmpty: {
    borderColor: '#3a3a3c',
  },
  tileFilled: {
    borderColor: '#565758',
  },
  tileLetter: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  resultContainer: {
    alignItems: 'center',
    paddingVertical: 10,
  },
  resultText: {
    fontSize: 18,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  keyboard: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    paddingHorizontal: 8,
  },
  keyboardRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 8,
    gap: 6,
  },
  key: {
    height: KEY_HEIGHT,
    minWidth: 32,
    paddingHorizontal: 10,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyWide: {
    minWidth: 50,
  },
  keyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  keyTextSmall: {
    fontSize: 12,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.85)',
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
    bottom: 180,
  },
  playAgainText: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.7)',
  },
});

export default WordleGame;
