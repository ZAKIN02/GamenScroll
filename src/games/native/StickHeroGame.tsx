/**
 * Stick Hero Style Game
 *
 * Tap and hold to grow a stick, release to drop it
 * Bridge the gap to the next platform
 * Inspired by Pillar Valley / Stick Hero
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptics } from './utils/gameEffects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const PLATFORM_Y = SCREEN_HEIGHT * 0.6;
const PLAYER_SIZE = 30;
const MIN_GAP = 50;
const MAX_GAP = 200;
const MIN_PLATFORM_WIDTH = 40;
const MAX_PLATFORM_WIDTH = 100;
const STICK_GROW_SPEED = 3;
const PERFECT_ZONE_WIDTH = 8;

interface Platform {
  x: number;
  width: number;
  hasBonus?: boolean;
}

interface StickHeroGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

type GamePhase = 'idle' | 'growing' | 'falling' | 'walking' | 'transitioning' | 'gameover';

const StickHeroGame: React.FC<StickHeroGameProps> = ({
  onGameOver,
  onScoreUpdate,
}) => {
  const [gameStarted, setGameStarted] = useState(false);
  const [phase, setPhase] = useState<GamePhase>('idle');
  const [score, setScore] = useState(0);
  const [stickLength, setStickLength] = useState(0);
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [showPerfect, setShowPerfect] = useState(false);

  const stickRotation = useRef(new Animated.Value(0)).current;
  const playerX = useRef(new Animated.Value(0)).current;
  const worldX = useRef(new Animated.Value(0)).current;
  const growingRef = useRef(false);
  const animationRef = useRef<number | null>(null);

  // Generate next platform
  const generatePlatform = useCallback((startX: number): Platform => {
    const gap = MIN_GAP + Math.random() * (MAX_GAP - MIN_GAP);
    const width = MIN_PLATFORM_WIDTH + Math.random() * (MAX_PLATFORM_WIDTH - MIN_PLATFORM_WIDTH);
    const hasBonus = Math.random() < 0.3;

    return {
      x: startX + gap,
      width,
      hasBonus,
    };
  }, []);

  // Initialize game
  const initGame = useCallback(() => {
    const firstPlatform: Platform = {
      x: 30,
      width: 80,
    };
    const secondPlatform = generatePlatform(firstPlatform.x + firstPlatform.width);
    const thirdPlatform = generatePlatform(secondPlatform.x + secondPlatform.width);

    setPlatforms([firstPlatform, secondPlatform, thirdPlatform]);
    setScore(0);
    setStickLength(0);
    setPhase('idle');
    setShowPerfect(false);
    stickRotation.setValue(0);
    playerX.setValue(firstPlatform.x + firstPlatform.width - PLAYER_SIZE - 5);
    worldX.setValue(0);
    setGameStarted(true);
  }, [generatePlatform, stickRotation, playerX, worldX]);

  // Start growing stick
  const handlePressIn = useCallback(() => {
    if (phase !== 'idle' || !gameStarted) return;

    haptics.light();
    setPhase('growing');
    growingRef.current = true;
    setStickLength(0);

    const grow = () => {
      if (!growingRef.current) return;
      setStickLength((prev) => prev + STICK_GROW_SPEED);
      animationRef.current = requestAnimationFrame(grow);
    };

    animationRef.current = requestAnimationFrame(grow);
  }, [phase, gameStarted]);

  // Release and drop stick
  const handlePressOut = useCallback(() => {
    if (phase !== 'growing') return;

    growingRef.current = false;
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
    }

    haptics.medium();
    setPhase('falling');

    // Animate stick falling
    Animated.timing(stickRotation, {
      toValue: 90,
      duration: 300,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      // Check if stick reaches next platform
      const currentPlatform = platforms[0];
      const nextPlatform = platforms[1];

      const stickEnd = currentPlatform.x + currentPlatform.width + stickLength;
      const nextPlatformStart = nextPlatform.x;
      const nextPlatformEnd = nextPlatform.x + nextPlatform.width;
      const perfectZoneStart = nextPlatform.x + nextPlatform.width / 2 - PERFECT_ZONE_WIDTH / 2;
      const perfectZoneEnd = perfectZoneStart + PERFECT_ZONE_WIDTH;

      const landedOnPlatform =
        stickEnd >= nextPlatformStart && stickEnd <= nextPlatformEnd;
      const isPerfect =
        stickEnd >= perfectZoneStart && stickEnd <= perfectZoneEnd;

      if (landedOnPlatform) {
        // Success! Walk across
        setPhase('walking');

        if (isPerfect) {
          haptics.success();
          setShowPerfect(true);
          setTimeout(() => setShowPerfect(false), 800);
        }

        const walkDistance = stickLength;
        const targetX = nextPlatform.x + nextPlatform.width - PLAYER_SIZE - 5;

        Animated.timing(playerX, {
          toValue: targetX,
          duration: walkDistance * 3,
          easing: Easing.linear,
          useNativeDriver: true,
        }).start(() => {
          // Score
          const points = isPerfect ? 2 : 1;
          const newScore = score + points;
          setScore(newScore);
          onScoreUpdate?.(newScore);

          // Transition world
          setPhase('transitioning');

          const moveAmount = nextPlatform.x - currentPlatform.x;

          Animated.parallel([
            Animated.timing(worldX, {
              toValue: -moveAmount,
              duration: 300,
              useNativeDriver: true,
            }),
            Animated.timing(playerX, {
              toValue: targetX - moveAmount,
              duration: 300,
              useNativeDriver: true,
            }),
          ]).start(() => {
            // Reset for next turn
            setPlatforms((prev) => {
              const newPlatforms = prev.slice(1);
              const lastPlatform = newPlatforms[newPlatforms.length - 1];
              newPlatforms.push(
                generatePlatform(lastPlatform.x + lastPlatform.width)
              );

              // Shift all platforms left
              return newPlatforms.map((p) => ({
                ...p,
                x: p.x - moveAmount,
              }));
            });

            worldX.setValue(0);
            stickRotation.setValue(0);
            setStickLength(0);
            setPhase('idle');
          });
        });
      } else {
        // Failed! Fall down
        haptics.error();
        setPhase('gameover');

        // Animate player falling
        Animated.timing(playerX, {
          toValue:
            stickEnd < nextPlatformStart
              ? currentPlatform.x + currentPlatform.width + stickLength / 2
              : nextPlatformEnd + 50,
          duration: 500,
          useNativeDriver: true,
        }).start(() => {
          setGameStarted(false);
          onGameOver?.(score);
        });
      }
    });
  }, [
    phase,
    platforms,
    stickLength,
    stickRotation,
    playerX,
    worldX,
    score,
    generatePlatform,
    onGameOver,
    onScoreUpdate,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Get current platform position for stick origin
  const currentPlatform = platforms[0];
  const stickOriginX = currentPlatform
    ? currentPlatform.x + currentPlatform.width
    : 0;

  return (
    <TouchableWithoutFeedback
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      onPress={() => {
        if (!gameStarted) {
          initGame();
        }
      }}
    >
      <View style={styles.container}>
        {/* Sky gradient */}
        <LinearGradient
          colors={['#1a1a2e', '#16213e', '#0f3460']}
          style={StyleSheet.absoluteFill}
        />

        {/* Stars */}
        {Array.from({ length: 20 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.star,
              {
                left: Math.random() * SCREEN_WIDTH,
                top: Math.random() * PLATFORM_Y * 0.6,
                width: 2 + Math.random() * 2,
                height: 2 + Math.random() * 2,
                opacity: 0.3 + Math.random() * 0.5,
              },
            ]}
          />
        ))}

        {/* Score */}
        <View style={styles.scoreContainer}>
          <Text style={styles.scoreText}>{score}</Text>
        </View>

        {/* Game world */}
        <Animated.View
          style={[styles.world, { transform: [{ translateX: worldX }] }]}
        >
          {/* Platforms */}
          {platforms.map((platform, index) => (
            <View
              key={index}
              style={[
                styles.platform,
                {
                  left: platform.x,
                  width: platform.width,
                  top: PLATFORM_Y,
                },
              ]}
            >
              {/* Platform top */}
              <View style={styles.platformTop} />

              {/* Bonus zone indicator */}
              {platform.hasBonus && (
                <View style={styles.bonusIndicator}>
                  <View style={styles.bonusDot} />
                </View>
              )}

              {/* Perfect zone on next platform */}
              {index === 1 && (
                <View
                  style={[
                    styles.perfectZone,
                    {
                      left: platform.width / 2 - PERFECT_ZONE_WIDTH / 2,
                      width: PERFECT_ZONE_WIDTH,
                    },
                  ]}
                />
              )}
            </View>
          ))}

          {/* Stick */}
          {stickLength > 0 && (
            <Animated.View
              style={[
                styles.stick,
                {
                  left: stickOriginX,
                  top: PLATFORM_Y,
                  height: stickLength,
                  transform: [
                    { translateY: 0 },
                    {
                      rotate: stickRotation.interpolate({
                        inputRange: [0, 90],
                        outputRange: ['0deg', '90deg'],
                      }),
                    },
                  ],
                  transformOrigin: 'bottom',
                },
              ]}
            />
          )}

          {/* Player */}
          {gameStarted && (
            <Animated.View
              style={[
                styles.player,
                {
                  transform: [
                    { translateX: playerX },
                    {
                      translateY:
                        phase === 'gameover'
                          ? SCREEN_HEIGHT
                          : PLATFORM_Y - PLAYER_SIZE,
                    },
                  ],
                },
              ]}
            >
              <View style={styles.playerBody}>
                <View style={styles.playerHead}>
                  <View style={styles.playerEye} />
                </View>
              </View>
              <View style={styles.playerLegs} />
            </Animated.View>
          )}
        </Animated.View>

        {/* Perfect indicator */}
        {showPerfect && (
          <View style={styles.perfectIndicator}>
            <Text style={styles.perfectText}>PERFECT!</Text>
          </View>
        )}

        {/* Start overlay */}
        {!gameStarted && phase !== 'gameover' && (
          <View style={styles.overlay}>
            <View style={styles.iconContainer}>
              <View style={styles.demoStick} />
              <View style={styles.demoPlatform} />
            </View>
            <Text style={styles.titleText}>STICK HERO</Text>
            <Text style={styles.instructionText}>
              Hold to grow stick{'\n'}Release to drop
            </Text>
          </View>
        )}

        {/* Game over overlay */}
        {!gameStarted && phase === 'gameover' && (
          <View style={styles.overlay}>
            <Text style={styles.gameOverText}>GAME OVER</Text>
            <Text style={styles.finalScoreText}>Score: {score}</Text>
            <View style={styles.playButton}>
              <View style={styles.playIcon} />
            </View>
            <Text style={styles.instructionText}>Tap to play again</Text>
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
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  scoreContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  scoreText: {
    fontSize: 64,
    fontWeight: '200',
    color: '#FFFFFF',
  },
  world: {
    flex: 1,
    position: 'relative',
  },
  platform: {
    position: 'absolute',
    height: SCREEN_HEIGHT * 0.4,
    backgroundColor: '#2D3436',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  platformTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 8,
    backgroundColor: '#636E72',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  perfectZone: {
    position: 'absolute',
    top: 0,
    height: 8,
    backgroundColor: '#FF6B6B',
    borderRadius: 2,
  },
  bonusIndicator: {
    position: 'absolute',
    top: -30,
    left: '50%',
    transform: [{ translateX: -10 }],
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 215, 0, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bonusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFD700',
  },
  stick: {
    position: 'absolute',
    width: 6,
    backgroundColor: '#E17055',
    borderRadius: 3,
    transformOrigin: 'bottom center',
  },
  player: {
    position: 'absolute',
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
  },
  playerBody: {
    width: PLAYER_SIZE - 6,
    height: PLAYER_SIZE - 10,
    backgroundColor: '#1A1A2E',
    borderRadius: 4,
    marginLeft: 3,
  },
  playerHead: {
    position: 'absolute',
    top: -8,
    left: 5,
    width: 18,
    height: 18,
    backgroundColor: '#1A1A2E',
    borderRadius: 9,
  },
  playerEye: {
    position: 'absolute',
    right: 3,
    top: 6,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#FFFFFF',
  },
  playerLegs: {
    position: 'absolute',
    bottom: 0,
    left: 8,
    width: 14,
    height: 6,
    backgroundColor: '#1A1A2E',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },
  perfectIndicator: {
    position: 'absolute',
    top: PLATFORM_Y - 80,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  perfectText: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFD700',
    textShadowColor: 'rgba(255, 215, 0, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  demoStick: {
    width: 6,
    height: 60,
    backgroundColor: '#E17055',
    borderRadius: 3,
    transform: [{ rotate: '45deg' }],
    marginBottom: -20,
    marginRight: 40,
  },
  demoPlatform: {
    width: 60,
    height: 30,
    backgroundColor: '#2D3436',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  titleText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 4,
    marginBottom: 16,
  },
  gameOverText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FF6B6B',
    marginBottom: 8,
  },
  finalScoreText: {
    fontSize: 24,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 24,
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
  instructionText: {
    marginTop: 24,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 22,
  },
});

export default StickHeroGame;
