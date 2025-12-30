/**
 * Native Brick Breaker Game - Neon Style
 *
 * Break all the bricks with the ball!
 * Drag paddle to control, don't let the ball fall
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
const PADDLE_WIDTH = 100;
const PADDLE_HEIGHT = 12;
const BALL_SIZE = 14;
const BRICK_ROWS = 6;
const BRICK_COLS = 8;
const BRICK_HEIGHT = 22;
const BRICK_GAP = 4;
const BRICK_WIDTH = (SCREEN_WIDTH - 32 - (BRICK_COLS - 1) * BRICK_GAP) / BRICK_COLS;
const BRICK_TOP_OFFSET = 120;
const PADDLE_Y = SCREEN_HEIGHT - 120;

interface Brick {
  id: number;
  x: number;
  y: number;
  color: string;
  hits: number;
  broken: boolean;
  hasPowerUp?: PowerUpType;
}

type PowerUpType = 'multiball' | 'bigpaddle' | 'slowball' | 'extralife';

interface PowerUp {
  id: number;
  x: number;
  y: number;
  type: PowerUpType;
  vy: number;
}

const POWER_UP_COLORS: Record<PowerUpType, string> = {
  multiball: '#FF00FF',    // Magenta
  bigpaddle: '#00FF00',    // Green
  slowball: '#00FFFF',     // Cyan
  extralife: '#FF0000',    // Red
};

const POWER_UP_ICONS: Record<PowerUpType, string> = {
  multiball: '⚡',
  bigpaddle: '↔',
  slowball: '🐢',
  extralife: '❤',
};

interface BrickBreakerGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

interface FloatingPoint {
  id: number;
  points: number;
  x: number;
  y: number;
  color: string;
}

const BRICK_COLORS = [
  ['#FF0066', '#FF3388'], // Row 1 - Pink
  ['#FF6B00', '#FF8833'], // Row 2 - Orange
  ['#FFD600', '#FFDF33'], // Row 3 - Yellow
  ['#00FF66', '#33FF88'], // Row 4 - Green
  ['#00D4FF', '#33DFFF'], // Row 5 - Cyan
  ['#AA00FF', '#BB33FF'], // Row 6 - Purple
];

// Ball trail component
const BallTrail = React.memo(({ positions }: { positions: Array<{ x: number; y: number }> }) => (
  <>
    {positions.slice(0, 6).map((pos, i) => {
      const opacity = 0.4 - (i * 0.06);
      const size = BALL_SIZE - (i * 1.5);
      if (opacity <= 0 || size <= 0) return null;
      return (
        <View
          key={i}
          style={[
            styles.ballTrail,
            {
              left: pos.x - size / 2,
              top: pos.y - size / 2,
              width: size,
              height: size,
              borderRadius: size / 2,
              opacity,
            },
          ]}
        />
      );
    })}
  </>
));

// Power-up component
const PowerUpView = React.memo(({ powerUp }: { powerUp: PowerUp }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.2, duration: 300, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
      ])
    ).start();
  }, [pulseAnim]);

  const color = POWER_UP_COLORS[powerUp.type];

  return (
    <Animated.View
      style={[
        styles.powerUp,
        {
          left: powerUp.x - 15,
          top: powerUp.y - 15,
          backgroundColor: color,
          shadowColor: color,
          transform: [{ scale: pulseAnim }],
        },
      ]}
    >
      <Text style={styles.powerUpIcon}>{POWER_UP_ICONS[powerUp.type]}</Text>
    </Animated.View>
  );
});

// Animated brick component
const BrickView = React.memo(({ brick }: { brick: Brick }) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (brick.broken) {
      Animated.timing(scaleAnim, {
        toValue: 0,
        duration: 150,
        useNativeDriver: true,
      }).start();
    }
  }, [brick.broken, scaleAnim]);

  if (brick.broken) return null;

  return (
    <Animated.View
      style={[
        styles.brick,
        {
          left: brick.x,
          top: brick.y,
          backgroundColor: brick.color,
          shadowColor: brick.color,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <View style={styles.brickHighlight} />
    </Animated.View>
  );
});

const BrickBreakerGame: React.FC<BrickBreakerGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [paddleX, setPaddleX] = useState(SCREEN_WIDTH / 2 - PADDLE_WIDTH / 2);
  const [ballX, setBallX] = useState(SCREEN_WIDTH / 2);
  const [ballY, setBallY] = useState(PADDLE_Y - BALL_SIZE - 5);
  const [ballVX, setBallVX] = useState(0);
  const [ballVY, setBallVY] = useState(0);
  const [bricks, setBricks] = useState<Brick[]>([]);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [ballLaunched, setBallLaunched] = useState(false);
  const [ballTrail, setBallTrail] = useState<Array<{ x: number; y: number }>>([]);
  const [floatingPoints, setFloatingPoints] = useState<FloatingPoint[]>([]);
  const [level, setLevel] = useState(1);
  const [powerUps, setPowerUps] = useState<PowerUp[]>([]);
  const [paddleWidth, setPaddleWidth] = useState(PADDLE_WIDTH);
  const [activePowerUp, setActivePowerUp] = useState<PowerUpType | null>(null);
  const [paused, setPaused] = useState(false);

  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const paddleRef = useRef(paddleX);
  const ballRef = useRef({ x: ballX, y: ballY, vx: 0, vy: 0 });
  const bricksRef = useRef<Brick[]>([]);
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const powerUpsRef = useRef<PowerUp[]>([]);
  const paddleWidthRef = useRef(PADDLE_WIDTH);
  const powerUpIdRef = useRef(0);
  const ballSpeedMultiplier = useRef(1);

  const showPoints = useCallback((points: number, x: number, y: number, color: string) => {
    const id = Date.now() + Math.random();
    setFloatingPoints(prev => [...prev, { id, points, x, y, color }]);
  }, []);

  const removeFloatingPoint = useCallback((id: number) => {
    setFloatingPoints(prev => prev.filter(p => p.id !== id));
  }, []);

  const createBricks = useCallback((levelNum: number): Brick[] => {
    const newBricks: Brick[] = [];
    let id = 0;
    const startX = 16;
    const powerUpTypes: PowerUpType[] = ['multiball', 'bigpaddle', 'slowball', 'extralife'];

    for (let row = 0; row < BRICK_ROWS; row++) {
      const colors = BRICK_COLORS[row % BRICK_COLORS.length];
      for (let col = 0; col < BRICK_COLS; col++) {
        // Some bricks require multiple hits at higher levels
        const hits = levelNum > 2 && row < 2 ? 2 : 1;
        // 15% chance of power-up
        const hasPowerUp = Math.random() < 0.15
          ? powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)]
          : undefined;
        newBricks.push({
          id: id++,
          x: startX + col * (BRICK_WIDTH + BRICK_GAP),
          y: BRICK_TOP_OFFSET + row * (BRICK_HEIGHT + BRICK_GAP),
          color: colors[0],
          hits,
          broken: false,
          hasPowerUp,
        });
      }
    }
    return newBricks;
  }, []);

  const resetBall = useCallback(() => {
    ballRef.current = {
      x: SCREEN_WIDTH / 2,
      y: PADDLE_Y - BALL_SIZE - 5,
      vx: 0,
      vy: 0,
    };
    trailRef.current = [];
    setBallX(ballRef.current.x);
    setBallY(ballRef.current.y);
    setBallVX(0);
    setBallVY(0);
    setBallTrail([]);
    setBallLaunched(false);
  }, []);

  const launchBall = useCallback(() => {
    if (ballLaunched) return;
    haptics.medium();
    const angle = (Math.random() * 60 - 30) * (Math.PI / 180); // -30 to 30 degrees
    const speed = 8;
    ballRef.current.vx = Math.sin(angle) * speed;
    ballRef.current.vy = -Math.cos(angle) * speed;
    setBallVX(ballRef.current.vx);
    setBallVY(ballRef.current.vy);
    setBallLaunched(true);
  }, [ballLaunched]);

  const spawnPowerUp = useCallback((x: number, y: number, type: PowerUpType) => {
    const newPowerUp: PowerUp = {
      id: powerUpIdRef.current++,
      x: x + BRICK_WIDTH / 2,
      y: y + BRICK_HEIGHT / 2,
      type,
      vy: 3,
    };
    powerUpsRef.current.push(newPowerUp);
    setPowerUps([...powerUpsRef.current]);
  }, []);

  const applyPowerUp = useCallback((type: PowerUpType) => {
    haptics.success();
    setActivePowerUp(type);

    switch (type) {
      case 'multiball':
        // Add velocity variation to create split effect
        const ball = ballRef.current;
        ball.vx += (Math.random() - 0.5) * 4;
        break;
      case 'bigpaddle':
        paddleWidthRef.current = PADDLE_WIDTH * 1.5;
        setPaddleWidth(PADDLE_WIDTH * 1.5);
        // Reset after 10 seconds
        setTimeout(() => {
          paddleWidthRef.current = PADDLE_WIDTH;
          setPaddleWidth(PADDLE_WIDTH);
          setActivePowerUp(null);
        }, 10000);
        break;
      case 'slowball':
        ballSpeedMultiplier.current = 0.6;
        // Reset after 8 seconds
        setTimeout(() => {
          ballSpeedMultiplier.current = 1;
          setActivePowerUp(null);
        }, 8000);
        break;
      case 'extralife':
        livesRef.current = Math.min(livesRef.current + 1, 5);
        setLives(livesRef.current);
        setActivePowerUp(null);
        break;
    }
  }, []);

  const initGame = useCallback(() => {
    const initialBricks = createBricks(1);
    setBricks(initialBricks);
    bricksRef.current = initialBricks;
    setPaddleX(SCREEN_WIDTH / 2 - PADDLE_WIDTH / 2);
    paddleRef.current = SCREEN_WIDTH / 2 - PADDLE_WIDTH / 2;
    setScore(0);
    scoreRef.current = 0;
    setLives(3);
    livesRef.current = 3;
    setLevel(1);
    setGameOver(false);
    setFloatingPoints([]);
    setPowerUps([]);
    powerUpsRef.current = [];
    setPaddleWidth(PADDLE_WIDTH);
    paddleWidthRef.current = PADDLE_WIDTH;
    ballSpeedMultiplier.current = 1;
    setActivePowerUp(null);
    setPaused(false);
    resetBall();
  }, [createBricks, resetBall]);

  const nextLevel = useCallback(() => {
    haptics.success();
    const nextLevelNum = level + 1;
    setLevel(nextLevelNum);
    const newBricks = createBricks(nextLevelNum);
    setBricks(newBricks);
    bricksRef.current = newBricks;
    // Reset power-ups and paddle
    setPowerUps([]);
    powerUpsRef.current = [];
    setPaddleWidth(PADDLE_WIDTH);
    paddleWidthRef.current = PADDLE_WIDTH;
    ballSpeedMultiplier.current = 1;
    setActivePowerUp(null);
    resetBall();
  }, [level, createBricks, resetBall]);

  const gameLoop = useCallback(() => {
    if (!ballLaunched) {
      // Ball follows paddle before launch
      ballRef.current.x = paddleRef.current + PADDLE_WIDTH / 2;
      setBallX(ballRef.current.x);
      return;
    }

    const ball = ballRef.current;

    // Update trail
    trailRef.current.unshift({ x: ball.x, y: ball.y });
    if (trailRef.current.length > 8) trailRef.current.pop();

    // Update position (with speed multiplier for slowball power-up)
    ball.x += ball.vx * ballSpeedMultiplier.current;
    ball.y += ball.vy * ballSpeedMultiplier.current;

    // Wall collisions
    if (ball.x <= BALL_SIZE / 2) {
      ball.x = BALL_SIZE / 2;
      ball.vx = Math.abs(ball.vx);
      haptics.light();
    } else if (ball.x >= SCREEN_WIDTH - BALL_SIZE / 2) {
      ball.x = SCREEN_WIDTH - BALL_SIZE / 2;
      ball.vx = -Math.abs(ball.vx);
      haptics.light();
    }

    // Top wall
    if (ball.y <= BALL_SIZE / 2 + 40) {
      ball.y = BALL_SIZE / 2 + 40;
      ball.vy = Math.abs(ball.vy);
      haptics.light();
    }

    // Paddle collision (using dynamic paddle width for power-ups)
    const currentPaddleWidth = paddleWidthRef.current;
    if (ball.y + BALL_SIZE / 2 >= PADDLE_Y && ball.y - BALL_SIZE / 2 <= PADDLE_Y + PADDLE_HEIGHT) {
      const paddleLeft = paddleRef.current;
      const paddleRight = paddleLeft + currentPaddleWidth;

      if (ball.x >= paddleLeft - BALL_SIZE / 2 && ball.x <= paddleRight + BALL_SIZE / 2) {
        ball.y = PADDLE_Y - BALL_SIZE / 2;
        ball.vy = -Math.abs(ball.vy);

        // Add spin based on where ball hit paddle
        const hitPos = (ball.x - paddleLeft) / currentPaddleWidth;
        ball.vx += (hitPos - 0.5) * 6;

        // Cap speed
        const speed = Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy);
        const maxSpeed = 12;
        if (speed > maxSpeed) {
          ball.vx = (ball.vx / speed) * maxSpeed;
          ball.vy = (ball.vy / speed) * maxSpeed;
        }

        haptics.light();
      }
    }

    // Ball fell below paddle
    if (ball.y > SCREEN_HEIGHT) {
      livesRef.current--;
      setLives(livesRef.current);

      if (livesRef.current <= 0) {
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        onGameOver?.(scoreRef.current);
      } else {
        haptics.warning();
        resetBall();
      }
      return;
    }

    // Brick collisions
    let bricksHit = false;
    for (const brick of bricksRef.current) {
      if (brick.broken) continue;

      const brickLeft = brick.x;
      const brickRight = brick.x + BRICK_WIDTH;
      const brickTop = brick.y;
      const brickBottom = brick.y + BRICK_HEIGHT;

      if (
        ball.x + BALL_SIZE / 2 >= brickLeft &&
        ball.x - BALL_SIZE / 2 <= brickRight &&
        ball.y + BALL_SIZE / 2 >= brickTop &&
        ball.y - BALL_SIZE / 2 <= brickBottom
      ) {
        // Hit brick
        brick.hits--;
        if (brick.hits <= 0) {
          brick.broken = true;
          const points = 10 * (BRICK_ROWS - Math.floor((brick.y - BRICK_TOP_OFFSET) / (BRICK_HEIGHT + BRICK_GAP)) + 1);
          scoreRef.current += points;
          setScore(scoreRef.current);
          onScoreUpdate?.(scoreRef.current);
          showPoints(points, brick.x + BRICK_WIDTH / 2, brick.y, brick.color);
          haptics.medium();

          // Spawn power-up if brick had one
          if (brick.hasPowerUp) {
            spawnPowerUp(brick.x, brick.y, brick.hasPowerUp);
          }
        } else {
          haptics.light();
        }

        // Determine collision side
        const overlapLeft = (ball.x + BALL_SIZE / 2) - brickLeft;
        const overlapRight = brickRight - (ball.x - BALL_SIZE / 2);
        const overlapTop = (ball.y + BALL_SIZE / 2) - brickTop;
        const overlapBottom = brickBottom - (ball.y - BALL_SIZE / 2);

        const minOverlapX = Math.min(overlapLeft, overlapRight);
        const minOverlapY = Math.min(overlapTop, overlapBottom);

        if (minOverlapX < minOverlapY) {
          ball.vx = -ball.vx;
        } else {
          ball.vy = -ball.vy;
        }

        bricksHit = true;
        break;
      }
    }

    if (bricksHit) {
      setBricks([...bricksRef.current]);
    }

    // Update power-ups (move down and check paddle collision)
    let powerUpsChanged = false;
    for (let i = powerUpsRef.current.length - 1; i >= 0; i--) {
      const pu = powerUpsRef.current[i];
      pu.y += pu.vy;

      // Check paddle collision
      const paddleLeft = paddleRef.current;
      const paddleRight = paddleLeft + currentPaddleWidth;
      if (
        pu.y >= PADDLE_Y - 15 &&
        pu.y <= PADDLE_Y + PADDLE_HEIGHT + 15 &&
        pu.x >= paddleLeft &&
        pu.x <= paddleRight
      ) {
        applyPowerUp(pu.type);
        powerUpsRef.current.splice(i, 1);
        powerUpsChanged = true;
        continue;
      }

      // Remove if off screen
      if (pu.y > SCREEN_HEIGHT) {
        powerUpsRef.current.splice(i, 1);
        powerUpsChanged = true;
      }
    }
    if (powerUpsChanged || powerUpsRef.current.length > 0) {
      setPowerUps([...powerUpsRef.current]);
    }

    // Check if all bricks are destroyed
    const remainingBricks = bricksRef.current.filter(b => !b.broken);
    if (remainingBricks.length === 0) {
      nextLevel();
      return;
    }

    // Update state
    setBallX(ball.x);
    setBallY(ball.y);
    setBallVX(ball.vx);
    setBallVY(ball.vy);
    setBallTrail([...trailRef.current]);
  }, [ballLaunched, resetBall, nextLevel, onGameOver, onScoreUpdate, showPoints, spawnPowerUp, applyPowerUp]);

  // Game loop using requestAnimationFrame for smooth updates
  useEffect(() => {
    if (gameStarted && !gameOver && !paused) {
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
  }, [gameStarted, gameOver, gameLoop, paused]);

  const togglePause = useCallback(() => {
    if (gameStarted && !gameOver && ballLaunched) {
      haptics.light();
      setPaused(p => !p);
    }
  }, [gameStarted, gameOver, ballLaunched]);

  const panResponder = useMemo(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        if (!ballLaunched && gameStarted) {
          launchBall();
        }
      },
      onPanResponderMove: (_, gestureState) => {
        const pw = paddleWidthRef.current;
        const newX = Math.max(0, Math.min(SCREEN_WIDTH - pw, gestureState.moveX - pw / 2));
        paddleRef.current = newX;
        setPaddleX(newX);
      },
    }),
  [ballLaunched, gameStarted, launchBall]);

  const startGame = useCallback(() => {
    haptics.medium();
    initGame();
    setGameStarted(true);
  }, [initGame]);

  // Lives display
  const livesDisplay = useMemo(() =>
    Array.from({ length: lives }).map((_, i) => (
      <View key={i} style={styles.life} />
    )),
  [lives]);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      {/* Gradient background */}
      <LinearGradient
        colors={['#0a0015', '#15002a', '#0a0015']}
        style={StyleSheet.absoluteFill}
      />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.livesContainer}>
          {livesDisplay}
        </View>
        <Text style={styles.score}>{score}</Text>
        <View style={styles.levelContainer}>
          <Text style={styles.levelText}>LVL {level}</Text>
          {gameStarted && ballLaunched && !gameOver && (
            <TouchableOpacity onPress={togglePause} style={styles.pauseButton}>
              {paused ? (
                <View style={styles.playIconSmall} />
              ) : (
                <View style={styles.pauseIcon}>
                  <View style={styles.pauseBar} />
                  <View style={styles.pauseBar} />
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Bricks */}
      {bricks.map(brick => (
        <BrickView key={brick.id} brick={brick} />
      ))}

      {/* Ball Trail */}
      <BallTrail positions={ballTrail} />

      {/* Ball */}
      {gameStarted && !gameOver && (
        <View
          style={[
            styles.ball,
            {
              left: ballX - BALL_SIZE / 2,
              top: ballY - BALL_SIZE / 2,
            },
          ]}
        />
      )}

      {/* Paddle */}
      <Animated.View
        style={[
          styles.paddle,
          {
            left: paddleX,
            top: PADDLE_Y,
            width: paddleWidth,
          },
        ]}
      >
        <LinearGradient
          colors={activePowerUp === 'bigpaddle' ? ['#00FF00', '#00AA00'] : ['#00FF88', '#00CC66']}
          style={StyleSheet.absoluteFill}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        />
      </Animated.View>

      {/* Power-ups */}
      {powerUps.map(pu => (
        <PowerUpView key={pu.id} powerUp={pu} />
      ))}

      {/* Active power-up indicator */}
      {activePowerUp && (
        <View style={styles.powerUpIndicator}>
          <Text style={[styles.powerUpIndicatorIcon, { color: POWER_UP_COLORS[activePowerUp] }]}>
            {POWER_UP_ICONS[activePowerUp]}
          </Text>
          <Text style={[styles.powerUpIndicatorText, { color: POWER_UP_COLORS[activePowerUp] }]}>
            {activePowerUp.toUpperCase()}
          </Text>
        </View>
      )}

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

      {/* Launch instruction */}
      {gameStarted && !ballLaunched && !gameOver && (
        <Text style={styles.launchText}>Tap to launch!</Text>
      )}

      {/* Pause Overlay */}
      {paused && (
        <TouchableOpacity style={styles.pauseOverlay} onPress={togglePause} activeOpacity={1}>
          <Text style={styles.pauseText}>PAUSED</Text>
          <Text style={styles.pauseHint}>Tap to continue</Text>
        </TouchableOpacity>
      )}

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
            <Text style={styles.instructionText}>Drag paddle to move</Text>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 50,
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  livesContainer: {
    flexDirection: 'row',
    gap: 6,
    minWidth: 60,
  },
  life: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FF0066',
    shadowColor: '#FF0066',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
  },
  score: {
    fontSize: 36,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  levelContainer: {
    minWidth: 60,
    alignItems: 'flex-end',
  },
  levelText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    letterSpacing: 2,
    textAlign: 'right',
  },
  pauseButton: {
    marginTop: 4,
    width: 32,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseIcon: {
    flexDirection: 'row',
    gap: 4,
  },
  pauseBar: {
    width: 4,
    height: 14,
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: 2,
  },
  playIconSmall: {
    width: 0,
    height: 0,
    borderLeftWidth: 10,
    borderTopWidth: 7,
    borderBottomWidth: 7,
    borderLeftColor: 'rgba(255,255,255,0.7)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  pauseOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  pauseText: {
    fontSize: 36,
    fontWeight: '300',
    color: '#FFFFFF',
    letterSpacing: 4,
  },
  pauseHint: {
    marginTop: 16,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
  },
  brick: {
    position: 'absolute',
    width: BRICK_WIDTH,
    height: BRICK_HEIGHT,
    borderRadius: 4,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 4,
    overflow: 'hidden',
  },
  brickHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  ball: {
    position: 'absolute',
    width: BALL_SIZE,
    height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#FFFFFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 8,
  },
  ballTrail: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.5)',
  },
  paddle: {
    position: 'absolute',
    height: PADDLE_HEIGHT,
    borderRadius: PADDLE_HEIGHT / 2,
    overflow: 'hidden',
    shadowColor: '#00FF88',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 15,
    elevation: 8,
  },
  powerUp: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 8,
  },
  powerUpIcon: {
    fontSize: 16,
    textAlign: 'center',
  },
  powerUpIndicator: {
    position: 'absolute',
    top: 90,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  powerUpIndicatorIcon: {
    fontSize: 20,
  },
  powerUpIndicatorText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1,
  },
  launchText: {
    position: 'absolute',
    top: PADDLE_Y - 60,
    left: 0,
    right: 0,
    textAlign: 'center',
    fontSize: 16,
    color: 'rgba(255,255,255,0.6)',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'rgba(0, 255, 136, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 255, 136, 0.1)',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 10,
    borderLeftWidth: 28,
    borderTopWidth: 18,
    borderBottomWidth: 18,
    borderLeftColor: 'rgba(0, 255, 136, 0.9)',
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
    color: '#FF0066',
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

export default BrickBreakerGame;
