/**
 * Native Doodle Jump Game - Space Theme
 *
 * Jump on platforms and go as high as you can!
 * Tilt or swipe to control movement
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
const PLAYER_SIZE = 40;
const PLATFORM_WIDTH = 70;
const PLATFORM_HEIGHT = 15;
const GRAVITY = 0.4;
const JUMP_FORCE = -14;
const PLATFORM_COUNT = 8;
const MOVE_SPEED = 8;

interface Platform {
  id: number;
  x: number;
  y: number;
  type: 'normal' | 'moving' | 'breaking' | 'spring';
  movingRight?: boolean;
  broken?: boolean;
}

interface DoodleJumpGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

interface FloatingPoint {
  id: number;
  points: number;
  x: number;
  y: number;
}

const COLORS = {
  player: '#4ADE80',
  playerGlow: '#22C55E',
  platform: '#60A5FA',
  platformGlow: '#3B82F6',
  moving: '#A78BFA',
  breaking: '#FBBF24',
  spring: '#F472B6',
};

// Animated player component
const Player = React.memo(({ x, y, velocityY }: { x: number; y: number; velocityY: number }) => {
  const bounceAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (velocityY < -10) {
      Animated.sequence([
        Animated.timing(bounceAnim, { toValue: 0.8, duration: 50, useNativeDriver: true }),
        Animated.spring(bounceAnim, { toValue: 1, friction: 3, useNativeDriver: true }),
      ]).start();
    }
  }, [velocityY < -10, bounceAnim]);

  const rotation = velocityY < 0 ? '-5deg' : velocityY > 8 ? '10deg' : '0deg';

  return (
    <Animated.View
      style={[
        styles.player,
        {
          left: x - PLAYER_SIZE / 2,
          top: y - PLAYER_SIZE / 2,
          transform: [
            { scaleY: bounceAnim },
            { rotate: rotation },
          ],
        },
      ]}
    >
      {/* Body */}
      <View style={styles.playerBody}>
        {/* Eyes */}
        <View style={styles.eyeContainer}>
          <View style={styles.eye}>
            <View style={styles.pupil} />
          </View>
          <View style={styles.eye}>
            <View style={styles.pupil} />
          </View>
        </View>
        {/* Feet */}
        <View style={styles.feet}>
          <View style={styles.foot} />
          <View style={styles.foot} />
        </View>
      </View>
    </Animated.View>
  );
});

// Platform component
const PlatformView = React.memo(({ platform }: { platform: Platform }) => {
  const getPlatformColor = () => {
    switch (platform.type) {
      case 'moving': return COLORS.moving;
      case 'breaking': return platform.broken ? '#6B7280' : COLORS.breaking;
      case 'spring': return COLORS.spring;
      default: return COLORS.platform;
    }
  };

  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (platform.broken) {
      Animated.timing(scaleAnim, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }).start();
    }
  }, [platform.broken, scaleAnim]);

  return (
    <Animated.View
      style={[
        styles.platform,
        {
          left: platform.x,
          top: platform.y,
          backgroundColor: getPlatformColor(),
          shadowColor: getPlatformColor(),
          transform: [{ scaleY: scaleAnim }],
        },
      ]}
    >
      {platform.type === 'spring' && (
        <View style={styles.spring}>
          <View style={styles.springCoil} />
        </View>
      )}
    </Animated.View>
  );
});

// Star background
const Stars = React.memo(() => {
  const stars = useMemo(() =>
    Array.from({ length: 30 }).map((_, i) => ({
      id: i,
      left: Math.random() * 100,
      top: Math.random() * 100,
      size: 1 + Math.random() * 2,
      opacity: 0.3 + Math.random() * 0.5,
    })),
  []);

  return (
    <>
      {stars.map(star => (
        <View
          key={star.id}
          style={[
            styles.star,
            {
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: star.size,
              height: star.size,
              opacity: star.opacity,
            },
          ]}
        />
      ))}
    </>
  );
});

const DoodleJumpGame: React.FC<DoodleJumpGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [playerX, setPlayerX] = useState(SCREEN_WIDTH / 2);
  const [playerY, setPlayerY] = useState(SCREEN_HEIGHT - 200);
  const [velocityY, setVelocityY] = useState(JUMP_FORCE);
  const [velocityX, setVelocityX] = useState(0);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);

  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const playerRef = useRef({ x: playerX, y: playerY, vy: velocityY, vx: 0 });
  const platformsRef = useRef<Platform[]>([]);
  const scoreRef = useRef(0);
  const maxHeightRef = useRef(0);
  const idCounter = useRef(0);

  const showPoints = useCallback((points: number, x: number, y: number) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const generatePlatform = useCallback((y: number): Platform => {
    const type = Math.random();
    let platformType: Platform['type'] = 'normal';
    if (scoreRef.current > 500) {
      if (type < 0.15) platformType = 'moving';
      else if (type < 0.25) platformType = 'breaking';
      else if (type < 0.35) platformType = 'spring';
    } else if (scoreRef.current > 200) {
      if (type < 0.1) platformType = 'moving';
      else if (type < 0.15) platformType = 'spring';
    }

    return {
      id: idCounter.current++,
      x: Math.random() * (SCREEN_WIDTH - PLATFORM_WIDTH),
      y,
      type: platformType,
      movingRight: Math.random() > 0.5,
      broken: false,
    };
  }, []);

  const initGame = useCallback(() => {
    const initialPlatforms: Platform[] = [];

    // Starting platform under player
    initialPlatforms.push({
      id: idCounter.current++,
      x: SCREEN_WIDTH / 2 - PLATFORM_WIDTH / 2,
      y: SCREEN_HEIGHT - 150,
      type: 'normal',
      broken: false,
    });

    // Generate initial platforms
    for (let i = 1; i < PLATFORM_COUNT; i++) {
      initialPlatforms.push(generatePlatform(SCREEN_HEIGHT - 150 - i * (SCREEN_HEIGHT / PLATFORM_COUNT)));
    }

    setPlatforms(initialPlatforms);
    platformsRef.current = initialPlatforms;
    setPlayerX(SCREEN_WIDTH / 2);
    setPlayerY(SCREEN_HEIGHT - 200);
    setVelocityY(JUMP_FORCE);
    setVelocityX(0);
    setScore(0);
    scoreRef.current = 0;
    maxHeightRef.current = 0;
    setGameOver(false);
    setFloatingPoints([]);

    playerRef.current = {
      x: SCREEN_WIDTH / 2,
      y: SCREEN_HEIGHT - 200,
      vy: JUMP_FORCE,
      vx: 0,
    };
  }, [generatePlatform]);

  const gameLoop = useCallback(() => {
    const player = playerRef.current;
    const currentPlatforms = platformsRef.current;

    // Apply gravity
    player.vy += GRAVITY;
    player.y += player.vy;
    player.x += player.vx;

    // Wrap around screen edges
    if (player.x < -PLAYER_SIZE / 2) {
      player.x = SCREEN_WIDTH + PLAYER_SIZE / 2;
    } else if (player.x > SCREEN_WIDTH + PLAYER_SIZE / 2) {
      player.x = -PLAYER_SIZE / 2;
    }

    // Check platform collisions (only when falling)
    if (player.vy > 0) {
      for (const platform of currentPlatforms) {
        if (platform.broken) continue;

        const platformTop = platform.y;
        const platformBottom = platform.y + PLATFORM_HEIGHT;
        const platformLeft = platform.x;
        const platformRight = platform.x + PLATFORM_WIDTH;

        const playerBottom = player.y + PLAYER_SIZE / 2;
        const playerLeft = player.x - PLAYER_SIZE / 2 + 5;
        const playerRight = player.x + PLAYER_SIZE / 2 - 5;

        if (
          playerBottom >= platformTop &&
          playerBottom <= platformBottom + 10 &&
          playerRight >= platformLeft &&
          playerLeft <= platformRight
        ) {
          // Collision!
          if (platform.type === 'breaking') {
            platform.broken = true;
            haptics.warning();
          } else {
            const jumpForce = platform.type === 'spring' ? JUMP_FORCE * 1.5 : JUMP_FORCE;
            player.vy = jumpForce;
            haptics.light();

            // Points for landing
            const points = platform.type === 'spring' ? 20 : 10;
            showPoints(points, platform.x + PLATFORM_WIDTH / 2, platform.y);
          }
          break;
        }
      }
    }

    // Move moving platforms
    for (const platform of currentPlatforms) {
      if (platform.type === 'moving' && !platform.broken) {
        const speed = 2;
        if (platform.movingRight) {
          platform.x += speed;
          if (platform.x > SCREEN_WIDTH - PLATFORM_WIDTH) {
            platform.movingRight = false;
          }
        } else {
          platform.x -= speed;
          if (platform.x < 0) {
            platform.movingRight = true;
          }
        }
      }
    }

    // Camera follow - scroll world down when player is above middle
    const scrollThreshold = SCREEN_HEIGHT / 3;
    if (player.y < scrollThreshold) {
      const scrollAmount = scrollThreshold - player.y;
      player.y = scrollThreshold;

      // Move all platforms down
      for (const platform of currentPlatforms) {
        platform.y += scrollAmount;
      }

      // Update score
      const heightGained = Math.floor(scrollAmount);
      if (heightGained > 0) {
        scoreRef.current += heightGained;
        setScore(scoreRef.current);
        onScoreUpdate?.(scoreRef.current);
      }

      // Remove platforms below screen and add new ones above
      platformsRef.current = currentPlatforms.filter(p => p.y < SCREEN_HEIGHT + 50);

      while (platformsRef.current.length < PLATFORM_COUNT) {
        const lowestY = Math.min(...platformsRef.current.map(p => p.y));
        const gap = 80 + Math.random() * 60;
        platformsRef.current.push(generatePlatform(lowestY - gap));
      }
    }

    // Game over check
    if (player.y > SCREEN_HEIGHT + PLAYER_SIZE) {
      haptics.error();
      setGameOver(true);
      setGameStarted(false);
      if (scoreRef.current > highScore) {
        setHighScore(scoreRef.current);
      }
      onGameOver?.(scoreRef.current);
      return;
    }

    // Update state
    setPlayerX(player.x);
    setPlayerY(player.y);
    setVelocityY(player.vy);
    setPlatforms([...platformsRef.current]);
  }, [generatePlatform, highScore, onGameOver, onScoreUpdate, showPoints]);

  // Game loop using requestAnimationFrame for smooth updates
  useEffect(() => {
    if (gameStarted && !gameOver) {
      let animationId: number;
      let lastTime = 0;

      const tick = (currentTime: number) => {
        if (!lastTime) lastTime = currentTime;
        if (currentTime - lastTime >= 16) {
          gameLoop();
          lastTime = currentTime;
        }
        animationId = requestAnimationFrame(tick);
      };

      animationId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(animationId);
    }
  }, [gameStarted, gameOver, gameLoop]);

  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gestureState) => {
        // Control player with horizontal drag
        playerRef.current.vx = gestureState.dx * 0.15;
      },
      onPanResponderRelease: () => {
        // Gradually slow down
        playerRef.current.vx *= 0.5;
      },
    }),
  []);

  const startGame = useCallback(() => {
    haptics.medium();
    initGame();
    setGameStarted(true);
  }, [initGame]);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Space gradient background */}
      <LinearGradient
        colors={['#0f0c29', '#302b63', '#24243e']}
        style={StyleSheet.absoluteFill}
      />

      {/* Stars */}
      <Stars />

      {/* Score display */}
      <View style={styles.scoreContainer}>
        <Text style={styles.score}>{score}</Text>
        {highScore > 0 && (
          <Text style={styles.highScore}>Best: {highScore}</Text>
        )}
      </View>

      {/* Platforms */}
      {platforms.map(platform => (
        <PlatformView key={platform.id} platform={platform} />
      ))}

      {/* Player */}
      {gameStarted && !gameOver && (
        <Player x={playerX} y={playerY} velocityY={velocityY} />
      )}

      {/* Floating Points */}
      {floatingPoints.map(fp => (
        <FloatingPoints
          key={fp.id}
          points={fp.points}
          x={fp.x}
          y={fp.y}
          color="#4ADE80"
          onComplete={() => removeFloatingPoint(fp.id)}
        />
      ))}

      {/* Start/Game Over Overlay */}
      {!gameStarted && (
        <TouchableOpacity style={styles.overlay} onPress={startGame} activeOpacity={1}>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          {gameOver ? (
            <View style={styles.gameOverContainer}>
              <Text style={styles.gameOverText}>GAME OVER</Text>
              <Text style={styles.finalScore}>Score: {score}</Text>
            </View>
          ) : (
            <Text style={styles.instructionText}>Drag left/right to move</Text>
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
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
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
  highScore: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 4,
  },
  player: {
    position: 'absolute',
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
  },
  playerBody: {
    flex: 1,
    backgroundColor: COLORS.player,
    borderRadius: PLAYER_SIZE / 2,
    shadowColor: COLORS.playerGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeContainer: {
    flexDirection: 'row',
    gap: 6,
    marginTop: -4,
  },
  eye: {
    width: 10,
    height: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pupil: {
    width: 5,
    height: 5,
    backgroundColor: '#1F2937',
    borderRadius: 2.5,
    marginTop: 1,
  },
  feet: {
    position: 'absolute',
    bottom: 2,
    flexDirection: 'row',
    gap: 8,
  },
  foot: {
    width: 10,
    height: 6,
    backgroundColor: COLORS.playerGlow,
    borderRadius: 3,
  },
  platform: {
    position: 'absolute',
    width: PLATFORM_WIDTH,
    height: PLATFORM_HEIGHT,
    borderRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 10,
    elevation: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spring: {
    position: 'absolute',
    top: -10,
    width: 16,
    height: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  springCoil: {
    width: 12,
    height: 10,
    borderWidth: 2,
    borderColor: '#FFF',
    borderRadius: 3,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'rgba(74, 222, 128, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(74, 222, 128, 0.1)',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 10,
    borderLeftWidth: 28,
    borderTopWidth: 18,
    borderBottomWidth: 18,
    borderLeftColor: 'rgba(74, 222, 128, 0.9)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  gameOverContainer: {
    marginTop: 30,
    alignItems: 'center',
  },
  gameOverText: {
    fontSize: 32,
    fontWeight: '300',
    color: '#F472B6',
    marginBottom: 12,
  },
  finalScore: {
    fontSize: 22,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '300',
  },
  instructionText: {
    marginTop: 30,
    fontSize: 16,
    color: 'rgba(255,255,255,0.5)',
  },
});

export default DoodleJumpGame;
