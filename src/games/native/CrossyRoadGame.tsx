/**
 * Crossy Road Style Game
 *
 * Top-down lane-based hopping game
 * Swipe up to hop forward, left/right to dodge
 * Avoid cars, catch logs on water
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { haptics } from './utils/gameEffects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Grid settings
const CELL_SIZE = 50;
const COLS = Math.floor(SCREEN_WIDTH / CELL_SIZE);
const VISIBLE_ROWS = Math.ceil(SCREEN_HEIGHT / CELL_SIZE) + 4;
const PLAYER_SIZE = 40;

// Lane types
type LaneType = 'grass' | 'road' | 'water' | 'train';

interface Lane {
  y: number;
  type: LaneType;
  direction: 'left' | 'right';
  speed: number;
  items: LaneItem[];
  hasLog?: boolean;
}

interface LaneItem {
  id: number;
  x: number;
  width: number;
  type: 'car' | 'truck' | 'train' | 'log' | 'lilypad';
  color: string;
}

interface CrossyRoadGameProps {
  onGameOver?: (score: number) => void;
  onScoreUpdate?: (score: number) => void;
}

// Colors
const COLORS = {
  grass: ['#4A7C23', '#5A8C33'] as const,
  grassDark: ['#3D6A1B', '#4D7A2B'] as const,
  road: ['#3D3D3D', '#4A4A4A'] as const,
  water: ['#2B7BB3', '#3B8BC3'] as const,
  train: ['#5D4037', '#6D5047'] as const,
  player: '#FFD93D',
  playerShadow: '#E8C930',
};

const CAR_COLORS = ['#FF6B6B', '#4ECDC4', '#FFE66D', '#A855F7', '#FF6B9D', '#6366F1'];
const TRUCK_COLORS = ['#1E3A5F', '#FF6B35', '#047857'];

const CrossyRoadGame: React.FC<CrossyRoadGameProps> = ({
  onGameOver,
  onScoreUpdate,
}) => {
  const [gameStarted, setGameStarted] = useState(false);
  const [gameOver, setGameOver] = useState(false);
  const [score, setScore] = useState(0);
  const [highestRow, setHighestRow] = useState(0);
  const [playerPos, setPlayerPos] = useState({ col: Math.floor(COLS / 2), row: 0 });
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [cameraY, setCameraY] = useState(0);

  const playerAnimX = useRef(new Animated.Value(playerPos.col * CELL_SIZE)).current;
  const playerAnimY = useRef(new Animated.Value(0)).current;
  const hopAnim = useRef(new Animated.Value(0)).current;
  const isHopping = useRef(false);
  const idCounter = useRef(0);

  // Generate lane items based on type
  const generateLaneItems = useCallback(
    (type: LaneType, direction: 'left' | 'right', speed: number): LaneItem[] => {
      const items: LaneItem[] = [];

      if (type === 'grass') {
        return items;
      }

      if (type === 'road') {
        const numCars = 2 + Math.floor(Math.random() * 2);
        const spacing = SCREEN_WIDTH / numCars;
        for (let i = 0; i < numCars; i++) {
          const isTruck = Math.random() < 0.3;
          items.push({
            id: idCounter.current++,
            x: i * spacing + Math.random() * (spacing / 2),
            width: isTruck ? 100 : 60,
            type: isTruck ? 'truck' : 'car',
            color: isTruck
              ? TRUCK_COLORS[Math.floor(Math.random() * TRUCK_COLORS.length)]
              : CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
          });
        }
      }

      if (type === 'water') {
        const numLogs = 2 + Math.floor(Math.random() * 2);
        const spacing = SCREEN_WIDTH / numLogs;
        for (let i = 0; i < numLogs; i++) {
          const isLily = Math.random() < 0.2;
          items.push({
            id: idCounter.current++,
            x: i * spacing + Math.random() * (spacing / 3),
            width: isLily ? 45 : 80 + Math.random() * 40,
            type: isLily ? 'lilypad' : 'log',
            color: isLily ? '#22C55E' : '#8B4513',
          });
        }
      }

      if (type === 'train') {
        // Train is long, spawns occasionally
        if (Math.random() < 0.3) {
          items.push({
            id: idCounter.current++,
            x: direction === 'right' ? -400 : SCREEN_WIDTH + 100,
            width: 400,
            type: 'train',
            color: '#EF4444',
          });
        }
      }

      return items;
    },
    []
  );

  // Generate a new lane
  const generateLane = useCallback(
    (y: number): Lane => {
      const rand = Math.random();
      let type: LaneType;

      if (y % 3 === 0) {
        type = 'grass';
      } else if (rand < 0.5) {
        type = 'road';
      } else if (rand < 0.8) {
        type = 'water';
      } else {
        type = 'train';
      }

      // First 3 lanes are always grass
      if (y < 3) type = 'grass';

      const direction = Math.random() < 0.5 ? 'left' : 'right';
      const baseSpeed = 1 + Math.random() * 1.5;
      const speed = type === 'train' ? baseSpeed * 3 : baseSpeed;

      return {
        y,
        type,
        direction,
        speed,
        items: generateLaneItems(type, direction, speed),
        hasLog: type === 'water',
      };
    },
    [generateLaneItems]
  );

  // Initialize game
  const initGame = useCallback(() => {
    const initialLanes: Lane[] = [];
    for (let i = -2; i < VISIBLE_ROWS + 5; i++) {
      initialLanes.push(generateLane(i));
    }

    setLanes(initialLanes);
    setPlayerPos({ col: Math.floor(COLS / 2), row: 0 });
    setHighestRow(0);
    setScore(0);
    setCameraY(0);
    playerAnimX.setValue(Math.floor(COLS / 2) * CELL_SIZE);
    playerAnimY.setValue(0);
    hopAnim.setValue(0);
    setGameOver(false);
    setGameStarted(true);
  }, [generateLane, playerAnimX, playerAnimY, hopAnim]);

  // Move player
  const movePlayer = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      if (isHopping.current || gameOver || !gameStarted) return;

      haptics.light();
      isHopping.current = true;

      setPlayerPos((prev) => {
        let newCol = prev.col;
        let newRow = prev.row;

        switch (direction) {
          case 'up':
            newRow = prev.row + 1;
            break;
          case 'down':
            newRow = Math.max(0, prev.row - 1);
            break;
          case 'left':
            newCol = Math.max(0, prev.col - 1);
            break;
          case 'right':
            newCol = Math.min(COLS - 1, prev.col + 1);
            break;
        }

        // Calculate new screen Y position
        const newScreenY = (newRow - cameraY / CELL_SIZE) * CELL_SIZE;

        // Animate hop
        Animated.parallel([
          Animated.timing(playerAnimX, {
            toValue: newCol * CELL_SIZE,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.timing(playerAnimY, {
            toValue: newScreenY,
            duration: 100,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(hopAnim, {
              toValue: -15,
              duration: 50,
              useNativeDriver: true,
            }),
            Animated.timing(hopAnim, {
              toValue: 0,
              duration: 50,
              useNativeDriver: true,
            }),
          ]),
        ]).start(() => {
          isHopping.current = false;
        });

        // Update score if moving forward
        if (newRow > highestRow) {
          const newScore = newRow;
          setHighestRow(newRow);
          setScore(newScore);
          onScoreUpdate?.(newScore);

          // Move camera up
          if (newRow > 3) {
            setCameraY(newRow * CELL_SIZE - 3 * CELL_SIZE);
          }

          // Generate new lanes
          setLanes((prevLanes) => {
            const maxY = Math.max(...prevLanes.map((l) => l.y));
            if (newRow > maxY - VISIBLE_ROWS) {
              const newLanes = [...prevLanes];
              for (let i = 1; i <= 3; i++) {
                newLanes.push(generateLane(maxY + i));
              }
              // Remove old lanes
              return newLanes.filter((l) => l.y > newRow - 10);
            }
            return prevLanes;
          });
        }

        return { col: newCol, row: newRow };
      });
    },
    [
      gameOver,
      gameStarted,
      cameraY,
      highestRow,
      playerAnimX,
      playerAnimY,
      hopAnim,
      generateLane,
      onScoreUpdate,
    ]
  );

  // Gesture handling
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderRelease: (_, gestureState) => {
        const { dx, dy } = gestureState;
        const threshold = 20;

        if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) {
          // Tap - move up
          movePlayer('up');
        } else if (Math.abs(dx) > Math.abs(dy)) {
          // Horizontal swipe
          movePlayer(dx > 0 ? 'right' : 'left');
        } else {
          // Vertical swipe
          movePlayer(dy < 0 ? 'up' : 'down');
        }
      },
    })
  ).current;

  // Update lane items (move cars, logs, etc.)
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    let animationId: number;
    let lastTime = 0;

    const tick = (currentTime: number) => {
      if (!lastTime) lastTime = currentTime;
      const delta = currentTime - lastTime;

      if (delta >= 16) {
        setLanes((prevLanes) =>
          prevLanes.map((lane) => {
            if (lane.type === 'grass') return lane;

            const newItems = lane.items.map((item) => {
              let newX = item.x;
              if (lane.direction === 'right') {
                newX += lane.speed;
                if (newX > SCREEN_WIDTH + item.width) {
                  newX = -item.width;
                }
              } else {
                newX -= lane.speed;
                if (newX < -item.width) {
                  newX = SCREEN_WIDTH + item.width;
                }
              }
              return { ...item, x: newX };
            });

            return { ...lane, items: newItems };
          })
        );

        lastTime = currentTime;
      }

      animationId = requestAnimationFrame(tick);
    };

    animationId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animationId);
  }, [gameStarted, gameOver]);

  // Collision detection
  useEffect(() => {
    if (!gameStarted || gameOver) return;

    const currentLane = lanes.find((l) => l.y === playerPos.row);
    if (!currentLane) return;

    const playerX = playerPos.col * CELL_SIZE + CELL_SIZE / 2;
    const playerLeft = playerX - PLAYER_SIZE / 2 + 5;
    const playerRight = playerX + PLAYER_SIZE / 2 - 5;

    if (currentLane.type === 'road' || currentLane.type === 'train') {
      // Check collision with cars/trains
      for (const item of currentLane.items) {
        const itemLeft = item.x;
        const itemRight = item.x + item.width;

        if (playerRight > itemLeft && playerLeft < itemRight) {
          // Hit!
          haptics.error();
          setGameOver(true);
          setGameStarted(false);
          onGameOver?.(score);
          return;
        }
      }
    }

    if (currentLane.type === 'water') {
      // Must be on a log or lilypad
      let onSafeSpot = false;
      for (const item of currentLane.items) {
        const itemLeft = item.x;
        const itemRight = item.x + item.width;

        if (playerRight > itemLeft + 10 && playerLeft < itemRight - 10) {
          onSafeSpot = true;

          // Move with the log
          setPlayerPos((prev) => {
            const movement = currentLane.direction === 'right' ? 0.5 : -0.5;
            const newCol = prev.col + movement / CELL_SIZE;
            playerAnimX.setValue(newCol * CELL_SIZE);
            return { ...prev };
          });
          break;
        }
      }

      if (!onSafeSpot) {
        // Drowned!
        haptics.error();
        setGameOver(true);
        setGameStarted(false);
        onGameOver?.(score);
      }
    }
  }, [lanes, playerPos, gameStarted, gameOver, score, onGameOver, playerAnimX]);

  // Render a lane
  const renderLane = (lane: Lane) => {
    const screenY = SCREEN_HEIGHT - (lane.y * CELL_SIZE - cameraY) - CELL_SIZE;

    if (screenY < -100 || screenY > SCREEN_HEIGHT + 100) return null;

    let bgColors: readonly [string, string];
    switch (lane.type) {
      case 'grass':
        bgColors = lane.y % 2 === 0 ? COLORS.grass : COLORS.grassDark;
        break;
      case 'road':
        bgColors = COLORS.road;
        break;
      case 'water':
        bgColors = COLORS.water;
        break;
      case 'train':
        bgColors = COLORS.train;
        break;
      default:
        bgColors = COLORS.grass;
    }

    return (
      <View
        key={lane.y}
        style={[styles.lane, { top: screenY, height: CELL_SIZE }]}
      >
        <LinearGradient
          colors={bgColors}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        {/* Road markings */}
        {lane.type === 'road' && (
          <View style={styles.roadMarkings}>
            {Array.from({ length: 8 }).map((_, i) => (
              <View key={i} style={styles.roadDash} />
            ))}
          </View>
        )}

        {/* Train tracks */}
        {lane.type === 'train' && (
          <View style={styles.trainTracks}>
            <View style={styles.rail} />
            <View style={styles.rail} />
          </View>
        )}

        {/* Lane items */}
        {lane.items.map((item) => (
          <View
            key={item.id}
            style={[
              styles.laneItem,
              {
                left: item.x,
                width: item.width,
                backgroundColor: item.color,
                height:
                  item.type === 'lilypad'
                    ? 40
                    : item.type === 'log'
                      ? CELL_SIZE - 10
                      : CELL_SIZE - 8,
                borderRadius:
                  item.type === 'lilypad'
                    ? 20
                    : item.type === 'log'
                      ? 8
                      : 4,
              },
            ]}
          >
            {/* Car details */}
            {item.type === 'car' && (
              <>
                <View style={styles.carWindshield} />
                <View
                  style={[
                    styles.carWheel,
                    { left: 8, top: -3 },
                  ]}
                />
                <View
                  style={[
                    styles.carWheel,
                    { right: 8, top: -3 },
                  ]}
                />
              </>
            )}

            {/* Truck details */}
            {item.type === 'truck' && (
              <View style={styles.truckCab} />
            )}

            {/* Log details */}
            {item.type === 'log' && (
              <>
                <View style={[styles.logRing, { left: 10 }]} />
                <View style={[styles.logRing, { left: 30 }]} />
                {item.width > 100 && <View style={[styles.logRing, { left: 60 }]} />}
              </>
            )}

            {/* Lilypad details */}
            {item.type === 'lilypad' && (
              <View style={styles.lilypadCenter} />
            )}
          </View>
        ))}
      </View>
    );
  };

  // Player render
  const renderPlayer = () => {
    const screenY = SCREEN_HEIGHT - (playerPos.row * CELL_SIZE - cameraY) - CELL_SIZE;

    return (
      <Animated.View
        style={[
          styles.player,
          {
            transform: [
              { translateX: playerAnimX },
              { translateY: Animated.subtract(
                new Animated.Value(screenY),
                hopAnim
              ) },
            ],
          },
        ]}
      >
        {/* Shadow */}
        <View style={styles.playerShadow} />
        {/* Body */}
        <View style={styles.playerBody}>
          {/* Eyes */}
          <View style={styles.playerEyesContainer}>
            <View style={styles.playerEye}>
              <View style={styles.playerPupil} />
            </View>
            <View style={styles.playerEye}>
              <View style={styles.playerPupil} />
            </View>
          </View>
          {/* Beak */}
          <View style={styles.playerBeak} />
        </View>
      </Animated.View>
    );
  };

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <LinearGradient
        colors={['#87CEEB', '#E0F4FF']}
        style={StyleSheet.absoluteFill}
      />

      {/* Lanes */}
      <View style={styles.gameArea}>
        {lanes.map(renderLane)}
        {gameStarted && !gameOver && renderPlayer()}
      </View>

      {/* Score */}
      <View style={styles.scoreContainer}>
        <Text style={styles.scoreText}>{score}</Text>
      </View>

      {/* Start overlay */}
      {!gameStarted && !gameOver && (
        <TouchableWithoutFeedback onPress={initGame}>
          <View style={styles.overlay}>
            <View style={styles.chickenIcon}>
              <View style={styles.chickenBody}>
                <View style={styles.chickenEye} />
                <View style={styles.chickenBeak} />
              </View>
            </View>
            <Text style={styles.titleText}>CROSSY HOP</Text>
            <Text style={styles.instructionText}>Tap or swipe to move</Text>
          </View>
        </TouchableWithoutFeedback>
      )}

      {/* Game over overlay */}
      {gameOver && (
        <TouchableWithoutFeedback onPress={initGame}>
          <View style={styles.overlay}>
            <Text style={styles.gameOverText}>GAME OVER</Text>
            <Text style={styles.finalScoreText}>Score: {score}</Text>
            <View style={styles.playButton}>
              <View style={styles.playIcon} />
            </View>
            <Text style={styles.instructionText}>Tap to play again</Text>
          </View>
        </TouchableWithoutFeedback>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gameArea: {
    flex: 1,
    overflow: 'hidden',
  },
  lane: {
    position: 'absolute',
    left: 0,
    right: 0,
    overflow: 'visible',
  },
  roadMarkings: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '50%',
    flexDirection: 'row',
    justifyContent: 'space-around',
    transform: [{ translateY: -2 }],
  },
  roadDash: {
    width: 30,
    height: 4,
    backgroundColor: '#FFD93D',
    borderRadius: 2,
  },
  trainTracks: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 10,
    bottom: 10,
    justifyContent: 'space-between',
  },
  rail: {
    height: 4,
    backgroundColor: '#8D8D8D',
  },
  laneItem: {
    position: 'absolute',
    top: 4,
    justifyContent: 'center',
  },
  carWindshield: {
    position: 'absolute',
    top: 6,
    left: 15,
    right: 15,
    height: 12,
    backgroundColor: 'rgba(135,206,235,0.6)',
    borderRadius: 3,
  },
  carWheel: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#333',
  },
  truckCab: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 30,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
  },
  logRing: {
    position: 'absolute',
    width: 15,
    height: '100%',
    backgroundColor: 'rgba(0,0,0,0.1)',
    borderRadius: 4,
  },
  lilypadCenter: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#86EFAC',
    transform: [{ translateX: -5 }, { translateY: -5 }],
  },
  player: {
    position: 'absolute',
    width: CELL_SIZE,
    height: CELL_SIZE,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerShadow: {
    position: 'absolute',
    bottom: 2,
    width: PLAYER_SIZE - 10,
    height: 8,
    backgroundColor: 'rgba(0,0,0,0.2)',
    borderRadius: 10,
  },
  playerBody: {
    width: PLAYER_SIZE,
    height: PLAYER_SIZE,
    backgroundColor: COLORS.player,
    borderRadius: PLAYER_SIZE / 2,
    borderWidth: 2,
    borderColor: COLORS.playerShadow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerEyesContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: -4,
  },
  playerEye: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  playerPupil: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#1A1D26',
  },
  playerBeak: {
    width: 0,
    height: 0,
    marginTop: 2,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF6B35',
  },
  scoreContainer: {
    position: 'absolute',
    top: 60,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  scoreText: {
    fontSize: 48,
    fontWeight: '700',
    color: '#1A1D26',
    textShadowColor: 'rgba(255,255,255,0.8)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 2,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chickenIcon: {
    marginBottom: 20,
  },
  chickenBody: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.player,
    borderWidth: 3,
    borderColor: COLORS.playerShadow,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chickenEye: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    marginTop: -10,
  },
  chickenBeak: {
    width: 0,
    height: 0,
    marginTop: 5,
    borderLeftWidth: 10,
    borderRightWidth: 10,
    borderTopWidth: 14,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FF6B35',
  },
  titleText: {
    fontSize: 36,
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
    marginTop: 16,
    fontSize: 14,
    color: 'rgba(255,255,255,0.6)',
  },
});

export default CrossyRoadGame;
