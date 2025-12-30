/**
 * Native Pong Game - Neon Style Optimized
 *
 * Ball trail, haptic feedback, smooth animations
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

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const GAME_WIDTH = SCREEN_WIDTH;
const GAME_HEIGHT = SCREEN_HEIGHT;
const PADDLE_WIDTH = 100;
const PADDLE_HEIGHT = 10;
const BALL_SIZE = 16;
const AI_PADDLE_SPEED = 5.5;
const PADDLE_OFFSET = 100;
const TRAIL_LENGTH = 8;

const COLORS = {
  player: '#10B981',
  playerGlow: '#34D399',
  ai: '#F472B6',
  aiGlow: '#F9A8D4',
  ball: '#FFFFFF',
  ballGlow: '#FFFFFF',
};

interface PongGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Ball trail component
const BallTrail = React.memo(({ positions }: { positions: Array<{ x: number; y: number }> }) => (
  <>
    {positions.map((pos, i) => {
      const opacity = 0.5 - (i * 0.06);
      const size = BALL_SIZE - (i * 1.5);
      if (opacity <= 0 || size <= 0) return null;
      return (
        <View
          key={i}
          style={[
            styles.ballTrail,
            {
              left: pos.x,
              top: pos.y,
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

const PongGame: React.FC<PongGameProps> = ({ onGameOver, onScoreUpdate }) => {
  const [playerX, setPlayerX] = useState(GAME_WIDTH / 2 - PADDLE_WIDTH / 2);
  const [aiX, setAiX] = useState(GAME_WIDTH / 2 - PADDLE_WIDTH / 2);
  const [ballX, setBallX] = useState(GAME_WIDTH / 2 - BALL_SIZE / 2);
  const [ballY, setBallY] = useState(GAME_HEIGHT / 2 - BALL_SIZE / 2);
  const [ballVX, setBallVX] = useState(5);
  const [ballVY, setBallVY] = useState(5);
  const [playerScore, setPlayerScore] = useState(0);
  const [aiScore, setAiScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [gameStarted, setGameStarted] = useState(false);
  const [ballTrail, setBallTrail] = useState<Array<{ x: number; y: number }>>([]);

  const gameLoopRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const ballRef = useRef({ x: ballX, y: ballY, vx: ballVX, vy: ballVY });
  const aiXRef = useRef(aiX);
  const playerXRef = useRef(playerX);
  const trailRef = useRef<Array<{ x: number; y: number }>>([]);
  const playerScoreRef = useRef(0);

  // Glow animations
  const playerGlow = useRef(new Animated.Value(0.8)).current;
  const aiGlow = useRef(new Animated.Value(0.8)).current;
  const ballGlow = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(ballGlow, { toValue: 0.5, duration: 400, useNativeDriver: true }),
        Animated.timing(ballGlow, { toValue: 1, duration: 400, useNativeDriver: true }),
      ])
    ).start();
  }, [ballGlow]);

  const WIN_SCORE = 5;

  const resetBall = useCallback((direction: number = 1) => {
    const newVX = (4 + Math.random() * 2.5) * (Math.random() > 0.5 ? 1 : -1);
    const newVY = (4 + Math.random() * 2.5) * direction;
    ballRef.current = {
      x: GAME_WIDTH / 2 - BALL_SIZE / 2,
      y: GAME_HEIGHT / 2 - BALL_SIZE / 2,
      vx: newVX,
      vy: newVY,
    };
    trailRef.current = [];
    setBallTrail([]);
    setBallX(ballRef.current.x);
    setBallY(ballRef.current.y);
    setBallVX(newVX);
    setBallVY(newVY);
  }, []);

  const resetGame = useCallback(() => {
    haptics.medium();
    setPlayerX(GAME_WIDTH / 2 - PADDLE_WIDTH / 2);
    setAiX(GAME_WIDTH / 2 - PADDLE_WIDTH / 2);
    playerXRef.current = GAME_WIDTH / 2 - PADDLE_WIDTH / 2;
    aiXRef.current = GAME_WIDTH / 2 - PADDLE_WIDTH / 2;
    setPlayerScore(0);
    setAiScore(0);
    playerScoreRef.current = 0;
    setGameOver(false);
    setGameStarted(true);
    trailRef.current = [];
    setBallTrail([]);
    resetBall(1);
  }, [resetBall]);

  const animatePaddleHit = useCallback((isPlayer: boolean) => {
    haptics.light();
    const anim = isPlayer ? playerGlow : aiGlow;
    Animated.sequence([
      Animated.timing(anim, { toValue: 1, duration: 50, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.8, duration: 150, useNativeDriver: true }),
    ]).start();
  }, [playerGlow, aiGlow]);

  const gameLoop = useCallback(() => {
    const ball = ballRef.current;

    // Update trail
    trailRef.current.unshift({ x: ball.x, y: ball.y });
    if (trailRef.current.length > TRAIL_LENGTH) {
      trailRef.current.pop();
    }

    // Update ball position
    ball.x += ball.vx;
    ball.y += ball.vy;

    // Wall collision (left/right)
    if (ball.x <= 0 || ball.x >= GAME_WIDTH - BALL_SIZE) {
      ball.vx = -ball.vx;
      ball.x = Math.max(0, Math.min(GAME_WIDTH - BALL_SIZE, ball.x));
      haptics.light();
    }

    // AI paddle movement - smarter AI
    const aiCenter = aiXRef.current + PADDLE_WIDTH / 2;
    const ballCenter = ball.x + BALL_SIZE / 2;
    const aiSpeed = AI_PADDLE_SPEED * (1 + Math.abs(ball.vy) / 20);

    if (aiCenter < ballCenter - 10) {
      aiXRef.current = Math.min(GAME_WIDTH - PADDLE_WIDTH, aiXRef.current + aiSpeed);
    } else if (aiCenter > ballCenter + 10) {
      aiXRef.current = Math.max(0, aiXRef.current - aiSpeed);
    }
    setAiX(aiXRef.current);

    // Player paddle collision (bottom)
    if (ball.y >= GAME_HEIGHT - PADDLE_OFFSET - BALL_SIZE) {
      const paddleLeft = playerXRef.current;
      const paddleRight = paddleLeft + PADDLE_WIDTH;
      if (ball.x + BALL_SIZE >= paddleLeft && ball.x <= paddleRight) {
        ball.vy = -Math.abs(ball.vy) * 1.03;
        ball.y = GAME_HEIGHT - PADDLE_OFFSET - BALL_SIZE;
        const hitPos = (ball.x + BALL_SIZE / 2 - paddleLeft) / PADDLE_WIDTH;
        ball.vx += (hitPos - 0.5) * 5;
        animatePaddleHit(true);
      }
    }

    // AI paddle collision (top)
    if (ball.y <= PADDLE_OFFSET + PADDLE_HEIGHT) {
      const paddleLeft = aiXRef.current;
      const paddleRight = paddleLeft + PADDLE_WIDTH;
      if (ball.x + BALL_SIZE >= paddleLeft && ball.x <= paddleRight) {
        ball.vy = Math.abs(ball.vy) * 1.03;
        ball.y = PADDLE_OFFSET + PADDLE_HEIGHT;
        const hitPos = (ball.x + BALL_SIZE / 2 - paddleLeft) / PADDLE_WIDTH;
        ball.vx += (hitPos - 0.5) * 5;
        animatePaddleHit(false);
      }
    }

    // Cap ball speed
    const maxSpeed = 15;
    ball.vx = Math.max(-maxSpeed, Math.min(maxSpeed, ball.vx));
    ball.vy = Math.max(-maxSpeed, Math.min(maxSpeed, ball.vy));

    // Scoring
    if (ball.y <= 0) {
      haptics.success();
      setPlayerScore(prev => {
        const newScore = prev + 1;
        playerScoreRef.current = newScore;
        onScoreUpdate?.(newScore);
        if (newScore >= WIN_SCORE) {
          setGameOver(true);
          setGameStarted(false);
          onGameOver?.(newScore);
        } else {
          setTimeout(() => resetBall(-1), 500);
        }
        return newScore;
      });
    } else if (ball.y >= GAME_HEIGHT - BALL_SIZE) {
      haptics.warning();
      setAiScore(prev => {
        const newScore = prev + 1;
        if (newScore >= WIN_SCORE) {
          setGameOver(true);
          setGameStarted(false);
          onGameOver?.(playerScoreRef.current);
        } else {
          setTimeout(() => resetBall(1), 500);
        }
        return newScore;
      });
    }

    setBallX(ball.x);
    setBallY(ball.y);
    setBallVX(ball.vx);
    setBallVY(ball.vy);
    setBallTrail([...trailRef.current]);
  }, [resetBall, animatePaddleHit, onScoreUpdate, onGameOver]);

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
        const newX = Math.max(0, Math.min(GAME_WIDTH - PADDLE_WIDTH,
          gestureState.moveX - PADDLE_WIDTH / 2));
        playerXRef.current = newX;
        setPlayerX(newX);
      },
    }),
  []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <LinearGradient
        colors={['#0a0515', '#1a0a2e', '#0f0f23']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      {/* Score Display */}
      <View style={styles.scoreContainer}>
        <Text style={[styles.score, { color: COLORS.ai }]}>{aiScore}</Text>
        <Text style={styles.scoreDivider}>-</Text>
        <Text style={[styles.score, { color: COLORS.player }]}>{playerScore}</Text>
      </View>

      {/* Center Line */}
      <View style={styles.centerLine} />

      {/* AI Paddle */}
      <Animated.View
        style={[
          styles.paddle,
          {
            left: aiX,
            top: PADDLE_OFFSET,
            backgroundColor: COLORS.ai,
            shadowColor: COLORS.aiGlow,
            shadowOpacity: aiGlow,
          },
        ]}
      />

      {/* Ball Trail */}
      <BallTrail positions={ballTrail} />

      {/* Ball */}
      <Animated.View
        style={[
          styles.ball,
          {
            left: ballX,
            top: ballY,
            shadowOpacity: ballGlow,
          },
        ]}
      />

      {/* Player Paddle */}
      <Animated.View
        style={[
          styles.paddle,
          {
            left: playerX,
            top: GAME_HEIGHT - PADDLE_OFFSET - PADDLE_HEIGHT,
            backgroundColor: COLORS.player,
            shadowColor: COLORS.playerGlow,
            shadowOpacity: playerGlow,
          },
        ]}
      />

      {/* YOU label */}
      <Text style={styles.youLabel}>YOU</Text>

      {/* Start/Game Over Overlay */}
      {!gameStarted && (
        <TouchableOpacity style={styles.overlay} onPress={resetGame} activeOpacity={1}>
          <View style={styles.playButton}>
            <View style={styles.playIcon} />
          </View>
          {gameOver && (
            <Text style={styles.resultText}>
              {playerScore >= WIN_SCORE ? 'YOU WIN!' : 'GAME OVER'}
            </Text>
          )}
          {!gameOver && (
            <Text style={styles.instructionText}>Drag paddle to play</Text>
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
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  score: {
    fontSize: 52,
    fontWeight: '200',
  },
  scoreDivider: {
    fontSize: 36,
    color: 'rgba(255,255,255,0.2)',
    marginHorizontal: 24,
  },
  centerLine: {
    position: 'absolute',
    top: '50%',
    left: 40,
    right: 40,
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  paddle: {
    position: 'absolute',
    width: PADDLE_WIDTH,
    height: PADDLE_HEIGHT,
    borderRadius: PADDLE_HEIGHT / 2,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 25,
    elevation: 12,
  },
  ball: {
    position: 'absolute',
    width: BALL_SIZE,
    height: BALL_SIZE,
    borderRadius: BALL_SIZE / 2,
    backgroundColor: COLORS.ball,
    shadowColor: COLORS.ballGlow,
    shadowOffset: { width: 0, height: 0 },
    shadowRadius: 20,
    elevation: 12,
  },
  ballTrail: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  youLabel: {
    position: 'absolute',
    top: 55,
    right: 30,
    fontSize: 12,
    color: 'rgba(255,255,255,0.3)',
    letterSpacing: 3,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playButton: {
    width: 90,
    height: 90,
    borderRadius: 45,
    borderWidth: 3,
    borderColor: 'rgba(16, 185, 129, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  playIcon: {
    width: 0,
    height: 0,
    marginLeft: 10,
    borderLeftWidth: 28,
    borderTopWidth: 18,
    borderBottomWidth: 18,
    borderLeftColor: 'rgba(16, 185, 129, 0.9)',
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  resultText: {
    marginTop: 30,
    fontSize: 28,
    color: '#FFFFFF',
    fontWeight: '300',
  },
  instructionText: {
    marginTop: 30,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.5)',
  },
});

export default PongGame;
