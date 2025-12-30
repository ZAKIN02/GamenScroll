/**
 * Native Stack Game
 *
 * Tap to stack blocks perfectly - popular mobile game
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptics } from './utils/gameEffects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const BLOCK_HEIGHT = 28;
const INITIAL_BLOCK_WIDTH = 180;
const BASE_SPEED = 4;
const SPEED_INCREMENT = 0.15;
const MAX_SPEED = 12;

interface Block {
  width: number;
  x: number;
  y: number;
  color: string;
  movingRight: boolean;
}

interface FallingBlock {
  id: number;
  x: number;
  y: number;
  width: number;
  color: string;
}

interface StackGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Color gradient based on score
const getBlockColor = (index: number): string => {
  const colors = [
    '#FF6B6B', '#FF8E72', '#FFB88C', '#FFD93D',
    '#6BCB77', '#4D96FF', '#9D65C9', '#FF6B9D',
    '#00D9FF', '#FF5E78', '#A855F7', '#10B981',
  ];
  return colors[index % colors.length];
};

// Animated falling piece
const FallingPiece = React.memo(({ block }: { block: FallingBlock }) => {
  const fallAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fallAnim, {
      toValue: SCREEN_HEIGHT,
      duration: 1000,
      useNativeDriver: true,
    }).start();
  }, [fallAnim]);

  return (
    <Animated.View
      style={[
        styles.fallingBlock,
        {
          left: block.x,
          width: block.width,
          backgroundColor: block.color,
          transform: [
            { translateY: fallAnim },
            { rotateZ: block.x > SCREEN_WIDTH / 2 ? '25deg' : '-25deg' },
          ],
          opacity: fallAnim.interpolate({
            inputRange: [0, SCREEN_HEIGHT / 2, SCREEN_HEIGHT],
            outputRange: [1, 0.5, 0],
          }),
        },
      ]}
    />
  );
});

// Perfect indicator
const PerfectIndicator = React.memo(() => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 100,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [scaleAnim, opacityAnim]);

  return (
    <Animated.View
      style={[
        styles.perfectIndicator,
        {
          transform: [{ scale: scaleAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <Text style={styles.perfectText}>PERFECT!</Text>
    </Animated.View>
  );
});

const StackGame: React.FC<StackGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [stack, setStack] = useState<Block[]>([]);
  const [currentBlock, setCurrentBlock] = useState<Block | null>(null);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [fallingBlocks, setFallingBlocks] = useState<FallingBlock[]>([]);
  const [showPerfect, setShowPerfect] = useState(false);
  const [perfectStreak, setPerfectStreak] = useState(0);

  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const currentBlockRef = useRef(currentBlock);
  const speedRef = useRef(BASE_SPEED);
  const idCounter = useRef(0);

  const initGame = useCallback(() => {
    // Create base block
    const baseBlock: Block = {
      width: INITIAL_BLOCK_WIDTH,
      x: SCREEN_WIDTH / 2 - INITIAL_BLOCK_WIDTH / 2,
      y: SCREEN_HEIGHT - 100,
      color: getBlockColor(0),
      movingRight: true,
    };

    // Create first moving block
    const firstBlock: Block = {
      width: INITIAL_BLOCK_WIDTH,
      x: -INITIAL_BLOCK_WIDTH,
      y: SCREEN_HEIGHT - 100 - BLOCK_HEIGHT,
      color: getBlockColor(1),
      movingRight: true,
    };

    setStack([baseBlock]);
    setCurrentBlock(firstBlock);
    currentBlockRef.current = firstBlock;
    setScore(0);
    setGameOver(false);
    setFallingBlocks([]);
    speedRef.current = BASE_SPEED;
    setPerfectStreak(0);
  }, []);

  const handleTap = useCallback(() => {
    if (!gameStarted) {
      haptics.medium();
      initGame();
      setGameStarted(true);
      return;
    }

    if (gameOver || !currentBlockRef.current) return;

    const current = currentBlockRef.current;
    const topStack = stack[stack.length - 1];

    // Calculate overlap
    const currentLeft = current.x;
    const currentRight = current.x + current.width;
    const stackLeft = topStack.x;
    const stackRight = topStack.x + topStack.width;

    const overlapLeft = Math.max(currentLeft, stackLeft);
    const overlapRight = Math.min(currentRight, stackRight);
    const overlapWidth = overlapRight - overlapLeft;

    if (overlapWidth <= 0) {
      // Complete miss
      haptics.error();

      // Make entire block fall
      setFallingBlocks(prev => [...prev, {
        id: idCounter.current++,
        x: current.x,
        y: current.y,
        width: current.width,
        color: current.color,
      }]);

      setGameOver(true);
      setGameStarted(false);
      onGameOver?.(score);
      return;
    }

    // Check for perfect stack (within 3px tolerance)
    const isPerfect = Math.abs(currentLeft - stackLeft) < 3 && Math.abs(currentRight - stackRight) < 3;

    if (isPerfect) {
      haptics.success();
      setShowPerfect(true);
      setPerfectStreak(prev => prev + 1);
      setTimeout(() => setShowPerfect(false), 800);

      // Perfect - block stays same size and centered on stack
      const newBlock: Block = {
        width: topStack.width,
        x: stackLeft,
        y: current.y,
        color: current.color,
        movingRight: current.movingRight,
      };

      const newScore = score + 1 + perfectStreak;
      setStack(prev => [...prev, newBlock]);
      setScore(newScore);
      onScoreUpdate?.(newScore);
    } else {
      haptics.light();
      setPerfectStreak(0);

      // Create the stacked block (overlapping part)
      const newBlock: Block = {
        width: overlapWidth,
        x: overlapLeft,
        y: current.y,
        color: current.color,
        movingRight: !current.movingRight,
      };

      // Create falling piece (cut off part)
      const cutOffWidth = current.width - overlapWidth;
      if (cutOffWidth > 0) {
        const cutOffX = currentLeft < stackLeft
          ? currentLeft
          : overlapRight;

        setFallingBlocks(prev => [...prev, {
          id: idCounter.current++,
          x: cutOffX,
          y: current.y,
          width: cutOffWidth,
          color: current.color,
        }]);
      }

      setStack(prev => [...prev, newBlock]);
      setScore(prev => {
        const newScore = prev + 1;
        onScoreUpdate?.(newScore);
        return newScore;
      });
    }

    // Create next moving block
    const newY = current.y - BLOCK_HEIGHT;
    const newWidth = isPerfect ? topStack.width : overlapWidth;
    const startsLeft = !current.movingRight;

    const nextBlock: Block = {
      width: newWidth,
      x: startsLeft ? -newWidth : SCREEN_WIDTH,
      y: newY,
      color: getBlockColor(stack.length + 1),
      movingRight: !startsLeft,
    };

    setCurrentBlock(nextBlock);
    currentBlockRef.current = nextBlock;

    // Increase speed
    speedRef.current = Math.min(MAX_SPEED, BASE_SPEED + (stack.length * SPEED_INCREMENT));

    // Clean up old falling blocks
    setTimeout(() => {
      setFallingBlocks(prev => prev.slice(-5));
    }, 1100);
  }, [gameStarted, gameOver, stack, score, perfectStreak, initGame, onGameOver, onScoreUpdate]);

  // Game loop - move current block using requestAnimationFrame
  useEffect(() => {
    if (gameStarted && !gameOver && currentBlockRef.current) {
      let animationId: number;
      let lastTime = 0;

      const tick = (currentTime: number) => {
        if (!lastTime) lastTime = currentTime;
        if (currentTime - lastTime >= 16) {
          if (!currentBlockRef.current) return;

          const block = currentBlockRef.current;
          let newX = block.x;

          if (block.movingRight) {
            newX += speedRef.current;
            if (newX + block.width > SCREEN_WIDTH) {
              newX = SCREEN_WIDTH - block.width;
              block.movingRight = false;
            }
          } else {
            newX -= speedRef.current;
            if (newX < 0) {
              newX = 0;
              block.movingRight = true;
            }
          }

          const updatedBlock = { ...block, x: newX };
          currentBlockRef.current = updatedBlock;
          setCurrentBlock(updatedBlock);
          lastTime = currentTime;
        }

        animationId = requestAnimationFrame(tick);
      };

      animationId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(animationId);
    }
  }, [gameStarted, gameOver]);

  // Calculate camera offset to keep stack visible
  const stackHeight = stack.length * BLOCK_HEIGHT;
  const cameraOffset = Math.max(0, stackHeight - SCREEN_HEIGHT * 0.4);

  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <View style={styles.container}>
        <LinearGradient
          colors={['#667eea', '#764ba2', '#f093fb']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Score */}
        <View style={styles.scoreContainer}>
          <Text style={styles.score}>{score}</Text>
          {perfectStreak > 1 && (
            <Text style={styles.streakText}>x{perfectStreak}</Text>
          )}
        </View>

        {/* Game area */}
        <View style={[styles.gameArea, { transform: [{ translateY: cameraOffset }] }]}>
          {/* Stack */}
          {stack.map((block, index) => (
            <View
              key={index}
              style={[
                styles.block,
                {
                  left: block.x,
                  top: block.y,
                  width: block.width,
                  backgroundColor: block.color,
                },
              ]}
            />
          ))}

          {/* Current block */}
          {currentBlock && gameStarted && !gameOver && (
            <View
              style={[
                styles.block,
                styles.currentBlock,
                {
                  left: currentBlock.x,
                  top: currentBlock.y,
                  width: currentBlock.width,
                  backgroundColor: currentBlock.color,
                  shadowColor: currentBlock.color,
                },
              ]}
            />
          )}

          {/* Falling blocks */}
          {fallingBlocks.map((block) => (
            <FallingPiece key={block.id} block={block} />
          ))}
        </View>

        {/* Perfect indicator */}
        {showPerfect && <PerfectIndicator />}

        {/* Start Overlay */}
        {!gameStarted && (
          <View style={styles.overlay}>
            <View style={styles.playButton}>
              <View style={styles.playIcon} />
            </View>
            {gameOver ? (
              <Text style={styles.gameOverText}>Score: {score}</Text>
            ) : (
              <Text style={styles.instructionText}>Tap to stack blocks</Text>
            )}
          </View>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scoreContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  score: {
    fontSize: 72,
    fontWeight: '200',
    color: '#FFFFFF',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  streakText: {
    fontSize: 24,
    color: '#FFD700',
    fontWeight: '600',
    marginTop: -10,
  },
  gameArea: {
    flex: 1,
    position: 'relative',
  },
  block: {
    position: 'absolute',
    height: BLOCK_HEIGHT,
    borderRadius: 4,
  },
  currentBlock: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
  },
  fallingBlock: {
    position: 'absolute',
    height: BLOCK_HEIGHT,
    borderRadius: 4,
  },
  perfectIndicator: {
    position: 'absolute',
    top: SCREEN_HEIGHT / 2 - 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 200,
  },
  perfectText: {
    fontSize: 42,
    fontWeight: '700',
    color: '#FFD700',
    textShadowColor: '#FF6B6B',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.5)',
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
  gameOverText: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
  },
});

export default StackGame;
