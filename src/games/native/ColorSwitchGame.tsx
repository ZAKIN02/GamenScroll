/**
 * Native Color Switch Game
 *
 * Tap to jump through matching color gates
 * Proper physics and collision detection
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { haptics } from './utils/gameEffects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Physics constants - tuned for snappy responsive feel
const BALL_SIZE = 24;
const GRAVITY = 0.6;
const JUMP_FORCE = -12;
const MAX_FALL_SPEED = 15;
const RING_OUTER_RADIUS = 70;
const RING_INNER_RADIUS = 50;
const RING_SPACING = 280;

// Colors in order: top-right, bottom-right, bottom-left, top-left
const COLORS = ['#F7DC6F', '#A855F7', '#3498DB', '#E74C3C']; // Yellow, Purple, Cyan, Red

interface Obstacle {
  id: number;
  y: number;
  type: 'ring' | 'star' | 'switcher';
  rotationAngle: number;
  rotationSpeed: number;
  passed: boolean;
  collected?: boolean;
}

interface ColorSwitchGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Animated color ring using SVG arcs
const ColorRing = React.memo(({ rotation }: { rotation: number }) => {
  const size = RING_OUTER_RADIUS * 2;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = RING_OUTER_RADIUS;
  const innerR = RING_INNER_RADIUS;

  // Create arc path for each quadrant
  const createArc = (startAngle: number, endAngle: number) => {
    const start1 = polarToCartesian(cx, cy, outerR, endAngle);
    const end1 = polarToCartesian(cx, cy, outerR, startAngle);
    const start2 = polarToCartesian(cx, cy, innerR, startAngle);
    const end2 = polarToCartesian(cx, cy, innerR, endAngle);

    return `M ${start1.x} ${start1.y}
            A ${outerR} ${outerR} 0 0 0 ${end1.x} ${end1.y}
            L ${start2.x} ${start2.y}
            A ${innerR} ${innerR} 0 0 1 ${end2.x} ${end2.y}
            Z`;
  };

  const polarToCartesian = (cx: number, cy: number, r: number, angle: number) => {
    const rad = (angle - 90) * Math.PI / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad),
    };
  };

  return (
    <View style={{ transform: [{ rotate: `${rotation}deg` }] }}>
      <Svg width={size} height={size}>
        <Path d={createArc(0, 90)} fill={COLORS[0]} />
        <Path d={createArc(90, 180)} fill={COLORS[1]} />
        <Path d={createArc(180, 270)} fill={COLORS[2]} />
        <Path d={createArc(270, 360)} fill={COLORS[3]} />
      </Svg>
    </View>
  );
});

// Star collectible
const Star = React.memo(({ collected }: { collected: boolean }) => {
  return (
    <View style={[styles.star, collected && styles.starCollected]}>
      <Text style={styles.starIcon}>★</Text>
    </View>
  );
});

// Color Switcher pickup
const ColorSwitcher = React.memo(({ rotation }: { rotation: number }) => {
  return (
    <View style={[styles.colorSwitcher, { transform: [{ rotate: `${rotation}deg` }] }]}>
      <View style={[styles.switcherQuadrant, { backgroundColor: COLORS[0], top: 0, right: 0 }]} />
      <View style={[styles.switcherQuadrant, { backgroundColor: COLORS[1], bottom: 0, right: 0 }]} />
      <View style={[styles.switcherQuadrant, { backgroundColor: COLORS[2], bottom: 0, left: 0 }]} />
      <View style={[styles.switcherQuadrant, { backgroundColor: COLORS[3], top: 0, left: 0 }]} />
    </View>
  );
});

const ColorSwitchGame: React.FC<ColorSwitchGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [ballY, setBallY] = useState(SCREEN_HEIGHT * 0.65);
  const [ballColor, setBallColor] = useState(0);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);
  const [cameraY, setCameraY] = useState(0);

  const velocityRef = useRef(0);
  const ballYRef = useRef(SCREEN_HEIGHT * 0.65);
  const ballColorRef = useRef(0);
  const cameraYRef = useRef(0);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const scoreRef = useRef(0);
  const idCounter = useRef(0);

  // Generate initial obstacles
  const generateObstacles = useCallback((startY: number, count: number): Obstacle[] => {
    const obs: Obstacle[] = [];
    let y = startY;

    for (let i = 0; i < count; i++) {
      // Color switcher before each ring
      obs.push({
        id: idCounter.current++,
        y: y + 80,
        type: 'switcher',
        rotationAngle: 0,
        rotationSpeed: 90, // degrees per second
        passed: false,
      });

      // Ring
      obs.push({
        id: idCounter.current++,
        y: y,
        type: 'ring',
        rotationAngle: Math.random() * 360,
        rotationSpeed: (60 + Math.random() * 40) * (Math.random() < 0.5 ? 1 : -1),
        passed: false,
      });

      // Star in center of ring
      obs.push({
        id: idCounter.current++,
        y: y,
        type: 'star',
        rotationAngle: 0,
        rotationSpeed: 0,
        passed: false,
        collected: false,
      });

      y -= RING_SPACING;
    }

    return obs;
  }, []);

  const initGame = useCallback(() => {
    const initialY = SCREEN_HEIGHT * 0.3;
    const initialObs = generateObstacles(initialY, 6);

    setBallY(SCREEN_HEIGHT * 0.65);
    setBallColor(0);
    setScore(0);
    setCameraY(0);
    setObstacles(initialObs);
    setGameOver(false);

    velocityRef.current = 0;
    ballYRef.current = SCREEN_HEIGHT * 0.65;
    ballColorRef.current = 0;
    cameraYRef.current = 0;
    obstaclesRef.current = initialObs;
    scoreRef.current = 0;
  }, [generateObstacles]);

  const handleTap = useCallback(() => {
    if (gameOver) return;

    if (!gameStarted) {
      haptics.medium();
      initGame();
      setGameStarted(true);
      return;
    }

    haptics.light();
    velocityRef.current = JUMP_FORCE;
  }, [gameOver, gameStarted, initGame]);

  // Get the color index at a specific angle on the ring
  const getColorAtAngle = (angle: number, ringRotation: number): number => {
    // Normalize angle to 0-360, accounting for ring rotation
    let normalizedAngle = (angle - ringRotation + 360) % 360;

    // Quadrant mapping: 0-90 = yellow(0), 90-180 = purple(1), 180-270 = cyan(2), 270-360 = red(3)
    if (normalizedAngle >= 0 && normalizedAngle < 90) return 0;
    if (normalizedAngle >= 90 && normalizedAngle < 180) return 1;
    if (normalizedAngle >= 180 && normalizedAngle < 270) return 2;
    return 3;
  };

  // Game loop
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    let lastTime = 0;
    let animationId: number;

    const tick = (currentTime: number) => {
      if (!lastTime) lastTime = currentTime;
      const dt = Math.min((currentTime - lastTime) / 1000, 0.05); // Delta time in seconds, capped
      lastTime = currentTime;

      // Apply gravity
      velocityRef.current += GRAVITY * 60 * dt;
      velocityRef.current = Math.min(velocityRef.current, MAX_FALL_SPEED);

      // Update ball position
      ballYRef.current += velocityRef.current;

      // Camera follows ball (smooth scroll up)
      const targetCameraY = Math.max(0, SCREEN_HEIGHT * 0.65 - ballYRef.current);
      cameraYRef.current += (targetCameraY - cameraYRef.current) * 0.1;

      // Update obstacle rotations
      obstaclesRef.current = obstaclesRef.current.map(obs => ({
        ...obs,
        rotationAngle: obs.rotationAngle + obs.rotationSpeed * dt,
      }));

      // Ball screen position
      const ballScreenY = ballYRef.current + cameraYRef.current;
      const ballCenterX = SCREEN_WIDTH / 2;
      const ballCenterY = ballScreenY + BALL_SIZE / 2;

      // Check floor collision
      if (ballScreenY > SCREEN_HEIGHT - 100) {
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        onGameOver?.(scoreRef.current);
        return;
      }

      // Check ceiling (don't go above screen)
      if (ballYRef.current < -cameraYRef.current) {
        ballYRef.current = -cameraYRef.current;
        velocityRef.current = 0;
      }

      // Collision detection
      for (const obs of obstaclesRef.current) {
        const obsScreenY = obs.y + cameraYRef.current;

        if (obs.type === 'star' && !obs.collected) {
          const starCenterY = obsScreenY + RING_OUTER_RADIUS;
          const dist = Math.abs(ballCenterY - starCenterY);
          if (dist < 25) {
            obs.collected = true;
            haptics.success();
            scoreRef.current += 1;
            setScore(scoreRef.current);
            onScoreUpdate?.(scoreRef.current);
          }
        }

        if (obs.type === 'switcher' && !obs.passed) {
          const switcherCenterY = obsScreenY + 20;
          const dist = Math.abs(ballCenterY - switcherCenterY);
          if (dist < 20) {
            obs.passed = true;
            haptics.light();
            // Change to a different color
            const newColor = (ballColorRef.current + 1 + Math.floor(Math.random() * 3)) % 4;
            ballColorRef.current = newColor;
            setBallColor(newColor);
          }
        }

        if (obs.type === 'ring') {
          const ringCenterX = SCREEN_WIDTH / 2;
          const ringCenterY = obsScreenY + RING_OUTER_RADIUS;

          // Distance from ball center to ring center
          const dx = ballCenterX - ringCenterX;
          const dy = ballCenterY - ringCenterY;
          const distFromCenter = Math.sqrt(dx * dx + dy * dy);

          // Check if ball is in the ring area (between inner and outer radius)
          const ballRadius = BALL_SIZE / 2;
          const isInRingArea = distFromCenter > RING_INNER_RADIUS - ballRadius &&
                              distFromCenter < RING_OUTER_RADIUS + ballRadius;

          if (isInRingArea) {
            // Calculate angle from ring center to ball
            const angle = Math.atan2(dy, dx) * 180 / Math.PI + 90; // +90 to start from top
            const normalizedAngle = (angle + 360) % 360;

            // Get color at this position
            const colorAtPosition = getColorAtAngle(normalizedAngle, obs.rotationAngle);

            // If colors don't match, game over
            if (colorAtPosition !== ballColorRef.current) {
              haptics.error();
              setGameOver(true);
              setGameStarted(false);
              onGameOver?.(scoreRef.current);
              return;
            }

            // Mark as passed if ball goes through center
            if (distFromCenter < RING_INNER_RADIUS - ballRadius && !obs.passed) {
              obs.passed = true;
            }
          }
        }
      }

      // Generate more obstacles if needed
      const topObstacle = Math.min(...obstaclesRef.current.map(o => o.y));
      if (topObstacle > ballYRef.current - SCREEN_HEIGHT) {
        const newObs = generateObstacles(topObstacle - RING_SPACING, 3);
        obstaclesRef.current = [...newObs, ...obstaclesRef.current];
      }

      // Remove obstacles that are way off screen
      obstaclesRef.current = obstaclesRef.current.filter(
        o => o.y + cameraYRef.current < SCREEN_HEIGHT + 200
      );

      // Update state
      setBallY(ballYRef.current);
      setCameraY(cameraYRef.current);
      setObstacles([...obstaclesRef.current]);

      animationId = requestAnimationFrame(tick);
    };

    animationId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationId);
  }, [gameStarted, gameOver, generateObstacles, onGameOver, onScoreUpdate]);

  return (
    <TouchableWithoutFeedback onPress={handleTap}>
      <View style={styles.container}>
        <LinearGradient
          colors={['#1a1a2e', '#16213e', '#0f3460']}
          style={StyleSheet.absoluteFill}
        />

        {/* Score */}
        <View style={styles.scoreContainer}>
          <Text style={styles.score}>{score}</Text>
        </View>

        {/* Game area */}
        <View style={styles.gameArea}>
          {/* Obstacles */}
          {obstacles.map((obs) => {
            const screenY = obs.y + cameraY;

            // Don't render off-screen obstacles
            if (screenY < -200 || screenY > SCREEN_HEIGHT + 100) return null;

            if (obs.type === 'ring') {
              return (
                <View
                  key={obs.id}
                  style={[styles.ringContainer, { top: screenY }]}
                >
                  <ColorRing rotation={obs.rotationAngle} />
                </View>
              );
            }

            if (obs.type === 'star') {
              return (
                <View
                  key={obs.id}
                  style={[styles.starContainer, { top: screenY + RING_OUTER_RADIUS - 15 }]}
                >
                  <Star collected={obs.collected || false} />
                </View>
              );
            }

            if (obs.type === 'switcher') {
              return (
                <View
                  key={obs.id}
                  style={[styles.switcherContainer, { top: screenY }]}
                >
                  <ColorSwitcher rotation={obs.rotationAngle} />
                </View>
              );
            }

            return null;
          })}

          {/* Ball */}
          {gameStarted && (
            <View
              style={[
                styles.ball,
                {
                  top: ballY + cameraY,
                  backgroundColor: COLORS[ballColor],
                  shadowColor: COLORS[ballColor],
                },
              ]}
            />
          )}
        </View>

        {/* Start Overlay */}
        {!gameStarted && (
          <View style={styles.overlay}>
            <View style={styles.playButton}>
              <View style={styles.playIcon} />
            </View>
            {gameOver ? (
              <Text style={styles.gameOverText}>Score: {score}</Text>
            ) : (
              <Text style={styles.instructionText}>Tap to jump through matching colors</Text>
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
  gameArea: {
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
    fontSize: 64,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  ball: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - BALL_SIZE / 2,
    width: BALL_SIZE,
    height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 50,
  },
  ringContainer: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - RING_OUTER_RADIUS,
    width: RING_OUTER_RADIUS * 2,
    height: RING_OUTER_RADIUS * 2,
  },
  starContainer: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 15,
    zIndex: 40,
  },
  star: {
    width: 30,
    height: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  starCollected: {
    opacity: 0,
  },
  starIcon: {
    fontSize: 28,
    color: '#FFFFFF',
  },
  switcherContainer: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 18,
    zIndex: 40,
  },
  colorSwitcher: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
  },
  switcherQuadrant: {
    position: 'absolute',
    width: 18,
    height: 18,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 200,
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
  gameOverText: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: '300',
    color: '#FFFFFF',
  },
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    paddingHorizontal: 40,
  },
});

export default ColorSwitchGame;
