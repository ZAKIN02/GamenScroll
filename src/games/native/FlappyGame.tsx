/**
 * Native Flappy Bird Game - Classic Style
 *
 * Classic Flappy Bird look with blue sky, green pipes, and yellow bird
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
const BIRD_WIDTH = 40;
const BIRD_HEIGHT = 28;
const BIRD_X = SCREEN_WIDTH * 0.25;
const PIPE_WIDTH = 60;
const PIPE_CAP_HEIGHT = 26;
const PIPE_CAP_OVERHANG = 6;
const PIPE_GAP = 180; // Gap between top and bottom pipes (increased for easier gameplay)
const GROUND_HEIGHT = 100;

// Physics tuned to feel like original Flappy Bird
const GRAVITY = 0.5;
const JUMP_VELOCITY = -9;
const PIPE_SPEED = 3;
const PIPE_SPACING = 300; // Distance between pipes (increased for playability)

// Classic Flappy Bird colors
const COLORS = {
  skyTop: '#4EC0CA',
  skyBottom: '#4EC0CA',
  pipe: '#73BF2E',
  pipeDark: '#558B2F',
  pipeLight: '#8BC34A',
  pipeCap: '#73BF2E',
  pipeCapDark: '#558B2F',
  pipeCapLight: '#8BC34A',
  ground: '#DED895',
  groundDark: '#C9B877',
  grass: '#5D8C2F',
  bird: '#F9C74F',
  birdDark: '#E8A838',
  birdLight: '#FCE38A',
  beak: '#E76F51',
  beakDark: '#C94A2A',
  wing: '#E8A838',
  eye: '#FFFFFF',
  pupil: '#000000',
};

interface Pipe {
  id: number;
  x: number;
  gapY: number;
  scored: boolean;
}

interface FlappyGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Classic Yellow Bird
const Bird = React.memo(({ y, velocity }: { y: number; velocity: number }) => {
  const wingAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(wingAnim, { toValue: 1, duration: 80, useNativeDriver: true }),
        Animated.timing(wingAnim, { toValue: 0, duration: 80, useNativeDriver: true }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [wingAnim]);

  const wingY = wingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [2, -4],
  });

  // Rotation based on velocity (-25 to +90 degrees)
  const rotation = Math.min(90, Math.max(-25, velocity * 4));

  return (
    <View
      style={[
        styles.birdContainer,
        {
          left: BIRD_X - BIRD_WIDTH / 2,
          top: y - BIRD_HEIGHT / 2,
          transform: [{ rotate: `${rotation}deg` }],
        },
      ]}
    >
      {/* Bird body */}
      <View style={styles.birdBody}>
        {/* Body highlight */}
        <View style={styles.birdHighlight} />

        {/* Eye white */}
        <View style={styles.birdEyeOuter}>
          <View style={styles.birdEye}>
            <View style={styles.birdPupil} />
          </View>
        </View>

        {/* Beak */}
        <View style={styles.beakTop} />
        <View style={styles.beakBottom} />

        {/* Wing */}
        <Animated.View
          style={[
            styles.birdWing,
            { transform: [{ translateY: wingY }] },
          ]}
        />

        {/* Tail */}
        <View style={styles.birdTail} />
      </View>
    </View>
  );
});

// Classic Green Pipe
const PipeView = React.memo(({ pipe }: { pipe: Pipe }) => {
  const topPipeHeight = pipe.gapY;
  const bottomPipeY = pipe.gapY + PIPE_GAP;
  const bottomPipeHeight = SCREEN_HEIGHT - bottomPipeY - GROUND_HEIGHT;

  return (
    <>
      {/* Top Pipe */}
      <View
        style={[
          styles.pipeContainer,
          {
            left: pipe.x,
            top: 0,
            height: topPipeHeight,
          },
        ]}
      >
        {/* Pipe body */}
        <View style={styles.pipeBody}>
          <View style={styles.pipeHighlight} />
          <View style={styles.pipeShadow} />
        </View>
        {/* Pipe cap at bottom */}
        <View style={[styles.pipeCap, styles.pipeCapBottom]}>
          <View style={styles.pipeCapHighlight} />
          <View style={styles.pipeCapShadow} />
        </View>
      </View>

      {/* Bottom Pipe */}
      <View
        style={[
          styles.pipeContainer,
          {
            left: pipe.x,
            top: bottomPipeY,
            height: bottomPipeHeight,
          },
        ]}
      >
        {/* Pipe cap at top */}
        <View style={[styles.pipeCap, styles.pipeCapTop]}>
          <View style={styles.pipeCapHighlight} />
          <View style={styles.pipeCapShadow} />
        </View>
        {/* Pipe body */}
        <View style={[styles.pipeBody, { marginTop: PIPE_CAP_HEIGHT }]}>
          <View style={styles.pipeHighlight} />
          <View style={styles.pipeShadow} />
        </View>
      </View>
    </>
  );
});

// Cloud component
const Cloud = React.memo(({ x, y, scale }: { x: number; y: number; scale: number }) => (
  <View style={[styles.cloud, { left: x, top: y, transform: [{ scale }] }]}>
    <View style={[styles.cloudPart, styles.cloudCenter]} />
    <View style={[styles.cloudPart, styles.cloudLeft]} />
    <View style={[styles.cloudPart, styles.cloudRight]} />
  </View>
));

const FlappyGame: React.FC<FlappyGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [birdY, setBirdY] = useState(SCREEN_HEIGHT / 2);
  const [velocity, setVelocity] = useState(0);
  const [pipes, setPipes] = useState<Pipe[]>([]);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);

  const gameOverRef = useRef(false);
  const birdYRef = useRef(birdY);
  const velocityRef = useRef(velocity);
  const pipesRef = useRef<Pipe[]>([]);
  const scoreRef = useRef(0);
  const pipeIdRef = useRef(0);

  // Memoized clouds
  const clouds = useMemo(() => [
    { key: 1, x: 50, y: 80, scale: 1 },
    { key: 2, x: 200, y: 150, scale: 0.7 },
    { key: 3, x: 320, y: 60, scale: 0.9 },
    { key: 4, x: 100, y: 200, scale: 0.6 },
  ], []);

  const jump = useCallback(() => {
    if (gameOver) return;

    if (!gameStarted) {
      setGameStarted(true);
      velocityRef.current = JUMP_VELOCITY;
      setVelocity(JUMP_VELOCITY);
      haptics.light();
      return;
    }

    velocityRef.current = JUMP_VELOCITY;
    setVelocity(JUMP_VELOCITY);
    haptics.light();
  }, [gameOver, gameStarted]);

  const checkCollision = useCallback((bY: number, currentPipes: Pipe[]): boolean => {
    // Floor/ceiling collision (with some padding)
    if (bY < BIRD_HEIGHT / 2 + 10 || bY > SCREEN_HEIGHT - GROUND_HEIGHT - BIRD_HEIGHT / 2) {
      return true;
    }

    // Pipe collision - use generous hitbox (8px padding on all sides)
    const hitboxPadding = 8;
    for (const pipe of currentPipes) {
      const pipeRight = pipe.x + PIPE_WIDTH;
      const pipeLeft = pipe.x;
      const birdLeft = BIRD_X - BIRD_WIDTH / 2 + hitboxPadding;
      const birdRight = BIRD_X + BIRD_WIDTH / 2 - hitboxPadding;
      const birdTop = bY - BIRD_HEIGHT / 2 + hitboxPadding;
      const birdBottom = bY + BIRD_HEIGHT / 2 - hitboxPadding;

      // Check if bird is horizontally aligned with pipe
      if (birdRight > pipeLeft && birdLeft < pipeRight) {
        const topPipeBottom = pipe.gapY;
        const bottomPipeTop = pipe.gapY + PIPE_GAP;

        // Check if bird is outside the gap
        if (birdTop < topPipeBottom || birdBottom > bottomPipeTop) {
          return true;
        }
      }
    }

    return false;
  }, []);

  const gameLoop = useCallback(() => {
    if (gameOverRef.current) return;

    velocityRef.current += GRAVITY;
    birdYRef.current += velocityRef.current;

    const updatedPipes: Pipe[] = [];
    for (const pipe of pipesRef.current) {
      const newX = pipe.x - PIPE_SPEED;

      if (newX + PIPE_WIDTH < 0) continue;

      if (!pipe.scored && newX + PIPE_WIDTH / 2 < BIRD_X) {
        pipe.scored = true;
        scoreRef.current += 1;
        setScore(scoreRef.current);
        onScoreUpdate?.(scoreRef.current);
        haptics.success();
      }

      updatedPipes.push({ ...pipe, x: newX });
    }
    pipesRef.current = updatedPipes;

    if (checkCollision(birdYRef.current, pipesRef.current)) {
      gameOverRef.current = true;
      haptics.error();
      setGameOver(true);
      onGameOver?.(scoreRef.current);
      return;
    }

    setBirdY(birdYRef.current);
    setVelocity(velocityRef.current);
    setPipes([...pipesRef.current]);
  }, [checkCollision, onGameOver, onScoreUpdate]);

  const spawnPipe = useCallback(() => {
    const minGapY = 120;
    const maxGapY = SCREEN_HEIGHT - GROUND_HEIGHT - PIPE_GAP - 120;
    const gapY = minGapY + Math.random() * (maxGapY - minGapY);

    const newPipe: Pipe = {
      id: pipeIdRef.current++,
      x: SCREEN_WIDTH + 20,
      gapY,
      scored: false,
    };

    pipesRef.current.push(newPipe);
    setPipes([...pipesRef.current]);
  }, []);

  const shouldSpawnPipe = useCallback((): boolean => {
    if (pipesRef.current.length === 0) return true;
    const lastPipe = pipesRef.current[pipesRef.current.length - 1];
    return lastPipe.x < SCREEN_WIDTH - PIPE_SPACING;
  }, []);

  const mainLoop = useCallback(() => {
    if (shouldSpawnPipe()) {
      spawnPipe();
    }
    gameLoop();
  }, [shouldSpawnPipe, spawnPipe, gameLoop]);

  useEffect(() => {
    if (gameStarted && !gameOver) {
      spawnPipe();

      let animationId: number;
      let lastTime = 0;

      const tick = (currentTime: number) => {
        if (gameOverRef.current) return;
        if (!lastTime) lastTime = currentTime;
        if (currentTime - lastTime >= 16) {
          mainLoop();
          lastTime = currentTime;
        }
        animationId = requestAnimationFrame(tick);
      };

      animationId = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(animationId);
    }
  }, [gameStarted, gameOver, mainLoop, spawnPipe]);

  const resetGame = useCallback(() => {
    haptics.medium();
    birdYRef.current = SCREEN_HEIGHT / 2;
    velocityRef.current = 0;
    pipesRef.current = [];
    scoreRef.current = 0;
    pipeIdRef.current = 0;
    gameOverRef.current = false;

    setBirdY(SCREEN_HEIGHT / 2);
    setVelocity(0);
    setPipes([]);
    setScore(0);
    setGameOver(false);
    setGameStarted(false);
  }, []);

  const handlePress = useCallback(() => {
    if (gameOver) {
      resetGame();
    } else {
      jump();
    }
  }, [gameOver, resetGame, jump]);

  return (
    <TouchableWithoutFeedback onPress={handlePress}>
      <View style={styles.container}>
        {/* Sky background */}
        <LinearGradient
          colors={[COLORS.skyTop, COLORS.skyBottom]}
          style={StyleSheet.absoluteFill}
        />

        {/* Clouds */}
        {clouds.map((cloud) => (
          <Cloud key={cloud.key} x={cloud.x} y={cloud.y} scale={cloud.scale} />
        ))}

        {/* Pipes */}
        {pipes.map((pipe) => (
          <PipeView key={pipe.id} pipe={pipe} />
        ))}

        {/* Bird - hide during game over */}
        {!gameOver && <Bird y={birdY} velocity={velocity} />}

        {/* Ground */}
        <View style={styles.ground}>
          <View style={styles.grassStripe} />
          <View style={styles.groundBase}>
            {/* Ground pattern */}
            {Array.from({ length: 20 }).map((_, i) => (
              <View key={i} style={[styles.groundDot, { left: i * 25 + 5 }]} />
            ))}
          </View>
        </View>

        {/* Score */}
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreText}>{score}</Text>
        </View>

        {/* Start Overlay */}
        {!gameStarted && !gameOver && (
          <View style={styles.overlay}>
            <Text style={styles.titleText}>TAP TO START</Text>
            <View style={styles.getReadyBird}>
              <Bird y={0} velocity={0} />
            </View>
          </View>
        )}

        {/* Game Over Overlay */}
        {gameOver && (
          <View style={styles.overlay}>
            <View style={styles.gameOverCard}>
              <Text style={styles.gameOverText}>GAME OVER</Text>
              <View style={styles.scoreBoard}>
                <View style={styles.scoreRow}>
                  <Text style={styles.scoreLabelText}>SCORE</Text>
                  <Text style={styles.scoreValueText}>{score}</Text>
                </View>
              </View>
            </View>
            <Text style={styles.tapToRestart}>Tap to play again</Text>
          </View>
        )}
      </View>
    </TouchableWithoutFeedback>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.skyTop,
  },
  // Bird styles
  birdContainer: {
    position: 'absolute',
    width: BIRD_WIDTH,
    height: BIRD_HEIGHT,
    zIndex: 10,
  },
  birdBody: {
    width: BIRD_WIDTH,
    height: BIRD_HEIGHT,
    backgroundColor: COLORS.bird,
    borderRadius: BIRD_HEIGHT / 2,
    borderWidth: 2,
    borderColor: COLORS.birdDark,
  },
  birdHighlight: {
    position: 'absolute',
    top: 3,
    left: 5,
    right: 10,
    height: 8,
    backgroundColor: COLORS.birdLight,
    borderRadius: 4,
    opacity: 0.6,
  },
  birdEyeOuter: {
    position: 'absolute',
    top: 4,
    right: 6,
    width: 14,
    height: 14,
    backgroundColor: COLORS.eye,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#333',
    justifyContent: 'center',
    alignItems: 'center',
  },
  birdEye: {
    width: 12,
    height: 12,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  birdPupil: {
    width: 6,
    height: 6,
    backgroundColor: COLORS.pupil,
    borderRadius: 3,
    marginRight: 1,
  },
  beakTop: {
    position: 'absolute',
    right: -10,
    top: 8,
    width: 14,
    height: 7,
    backgroundColor: COLORS.beak,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 2,
  },
  beakBottom: {
    position: 'absolute',
    right: -8,
    top: 15,
    width: 12,
    height: 5,
    backgroundColor: COLORS.beakDark,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 4,
  },
  birdWing: {
    position: 'absolute',
    top: 10,
    left: 3,
    width: 16,
    height: 12,
    backgroundColor: COLORS.wing,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.birdDark,
  },
  birdTail: {
    position: 'absolute',
    left: -6,
    top: 8,
    width: 10,
    height: 10,
    backgroundColor: COLORS.birdDark,
    borderRadius: 5,
  },
  // Pipe styles
  pipeContainer: {
    position: 'absolute',
    width: PIPE_WIDTH,
    zIndex: 5,
  },
  pipeBody: {
    flex: 1,
    backgroundColor: COLORS.pipe,
    borderLeftWidth: 3,
    borderRightWidth: 3,
    borderLeftColor: COLORS.pipeLight,
    borderRightColor: COLORS.pipeDark,
  },
  pipeHighlight: {
    position: 'absolute',
    left: 3,
    top: 0,
    bottom: 0,
    width: 8,
    backgroundColor: COLORS.pipeLight,
    opacity: 0.5,
  },
  pipeShadow: {
    position: 'absolute',
    right: 3,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: COLORS.pipeDark,
    opacity: 0.3,
  },
  pipeCap: {
    position: 'absolute',
    left: -PIPE_CAP_OVERHANG,
    width: PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
    height: PIPE_CAP_HEIGHT,
    backgroundColor: COLORS.pipeCap,
    borderWidth: 3,
    borderColor: COLORS.pipeDark,
    borderRadius: 3,
  },
  pipeCapTop: {
    top: 0,
  },
  pipeCapBottom: {
    bottom: 0,
  },
  pipeCapHighlight: {
    position: 'absolute',
    left: 3,
    top: 3,
    bottom: 3,
    width: 10,
    backgroundColor: COLORS.pipeCapLight,
    opacity: 0.5,
    borderRadius: 2,
  },
  pipeCapShadow: {
    position: 'absolute',
    right: 3,
    top: 3,
    bottom: 3,
    width: 8,
    backgroundColor: COLORS.pipeCapDark,
    opacity: 0.3,
    borderRadius: 2,
  },
  // Cloud styles
  cloud: {
    position: 'absolute',
    width: 80,
    height: 30,
    zIndex: 1,
  },
  cloudPart: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 20,
  },
  cloudCenter: {
    width: 50,
    height: 30,
    left: 15,
    top: 0,
  },
  cloudLeft: {
    width: 35,
    height: 25,
    left: 0,
    top: 5,
  },
  cloudRight: {
    width: 35,
    height: 25,
    right: 0,
    top: 5,
  },
  // Ground styles
  ground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: GROUND_HEIGHT,
    zIndex: 8,
  },
  grassStripe: {
    height: 15,
    backgroundColor: COLORS.grass,
  },
  groundBase: {
    flex: 1,
    backgroundColor: COLORS.ground,
  },
  groundDot: {
    position: 'absolute',
    top: 10,
    width: 8,
    height: 8,
    backgroundColor: COLORS.groundDark,
    borderRadius: 4,
    opacity: 0.5,
  },
  // Score styles
  scoreContainer: {
    position: 'absolute',
    top: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 15,
  },
  scoreText: {
    fontSize: 72,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#000000',
    textShadowOffset: { width: 3, height: 3 },
    textShadowRadius: 0,
  },
  // Overlay styles
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  titleText: {
    fontSize: 36,
    fontWeight: '900',
    color: '#FFFFFF',
    textShadowColor: '#000000',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 0,
    marginBottom: 40,
  },
  getReadyBird: {
    width: BIRD_WIDTH,
    height: BIRD_HEIGHT,
  },
  gameOverCard: {
    backgroundColor: COLORS.ground,
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 4,
    borderColor: COLORS.groundDark,
    minWidth: 200,
  },
  gameOverText: {
    fontSize: 28,
    fontWeight: '900',
    color: '#D35400',
    marginBottom: 16,
  },
  scoreBoard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 16,
    width: '100%',
    borderWidth: 2,
    borderColor: '#C0C0C0',
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  scoreLabelText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#D35400',
  },
  scoreValueText: {
    fontSize: 24,
    fontWeight: '900',
    color: '#333',
  },
  tapToRestart: {
    marginTop: 24,
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    textShadowColor: '#000000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 0,
  },
});

export default FlappyGame;
