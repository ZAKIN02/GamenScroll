import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  Easing,
  runOnJS,
  interpolate,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ShatteredGlassProps {
  origin?: { x: number; y: number };
  onComplete?: () => void;
  enableHaptics?: boolean;
}

interface Shard {
  id: number;
  points: string; // SVG path points for polygon
  centerX: number;
  centerY: number;
  rotation: number;
  targetX: number;
  targetY: number;
  delay: number;
  size: number;
}

// Generate random polygon points for glass shards
function generateShardPath(centerX: number, centerY: number, size: number): string {
  const points: { x: number; y: number }[] = [];
  const numSides = 4 + Math.floor(Math.random() * 3); // 4-6 sides

  for (let i = 0; i < numSides; i++) {
    const angle = (i / numSides) * Math.PI * 2 + Math.random() * 0.5;
    const radius = size * (0.5 + Math.random() * 0.5);
    points.push({
      x: centerX + Math.cos(angle) * radius,
      y: centerY + Math.sin(angle) * radius,
    });
  }

  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ') + 'Z';
}

// Generate shard data
function generateShards(origin: { x: number; y: number }): Shard[] {
  const shards: Shard[] = [];
  const numShards = 15;

  for (let i = 0; i < numShards; i++) {
    // Distribute shards in a circular pattern from origin
    const angle = (i / numShards) * Math.PI * 2 + Math.random() * 0.3;
    const distance = 30 + Math.random() * 80;
    const centerX = origin.x + Math.cos(angle) * distance * 0.3;
    const centerY = origin.y + Math.sin(angle) * distance * 0.3;

    // Target position (where shard falls to)
    const fallAngle = angle + (Math.random() - 0.5) * 0.5;
    const fallDistance = 150 + Math.random() * 200;
    const targetX = origin.x + Math.cos(fallAngle) * fallDistance;
    const targetY = origin.y + Math.sin(fallAngle) * fallDistance + 300; // Falls down

    const size = 20 + Math.random() * 40;

    shards.push({
      id: i,
      points: generateShardPath(0, 0, size),
      centerX,
      centerY,
      rotation: Math.random() * 360,
      targetX,
      targetY,
      delay: Math.random() * 100,
      size,
    });
  }

  return shards;
}

const GlassShard = React.memo(function GlassShard({
  shard,
  onFinish,
}: {
  shard: Shard;
  onFinish?: () => void;
}) {
  const translateX = useSharedValue(shard.centerX);
  const translateY = useSharedValue(shard.centerY);
  const rotation = useSharedValue(shard.rotation);
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Explode outward then fall with gravity
    translateX.value = withDelay(
      shard.delay,
      withTiming(shard.targetX, {
        duration: 800,
        easing: Easing.out(Easing.quad),
      })
    );

    translateY.value = withDelay(
      shard.delay,
      withTiming(shard.targetY, {
        duration: 800,
        easing: Easing.in(Easing.quad), // Gravity effect
      })
    );

    // Spin while falling
    rotation.value = withDelay(
      shard.delay,
      withTiming(shard.rotation + 180 + Math.random() * 360, {
        duration: 800,
        easing: Easing.linear,
      })
    );

    // Shrink slightly
    scale.value = withDelay(
      shard.delay + 400,
      withTiming(0.3, { duration: 400 })
    );

    // Fade out
    opacity.value = withDelay(
      shard.delay + 500,
      withTiming(0, { duration: 300 }, () => {
        if (onFinish) runOnJS(onFinish)();
      })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { rotate: `${rotation.value}deg` },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.shard, animStyle, { width: shard.size, height: shard.size }]}>
      <View style={styles.shardInner}>
        {/* Glass highlight */}
        <View style={styles.shardHighlight} />
      </View>
    </Animated.View>
  );
});

const CrackPattern = React.memo(function CrackPattern({
  origin,
}: {
  origin: { x: number; y: number };
}) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Quick expand
    scale.value = withSequence(
      withTiming(1.5, { duration: 100, easing: Easing.out(Easing.cubic) }),
      withTiming(2, { duration: 200 })
    );

    // Flash then fade
    opacity.value = withSequence(
      withTiming(0.8, { duration: 50 }),
      withDelay(150, withTiming(0, { duration: 200 }))
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  // Generate crack lines radiating from center
  const cracks = Array.from({ length: 8 }).map((_, i) => {
    const angle = (i / 8) * Math.PI * 2;
    return {
      rotate: `${(angle * 180) / Math.PI}deg`,
      length: 60 + Math.random() * 40,
    };
  });

  return (
    <Animated.View
      style={[
        styles.crackContainer,
        animStyle,
        { left: origin.x - 75, top: origin.y - 75 },
      ]}
    >
      {cracks.map((crack, i) => (
        <View
          key={i}
          style={[
            styles.crackLine,
            {
              transform: [{ rotate: crack.rotate }],
              width: crack.length,
            },
          ]}
        />
      ))}
      {/* Secondary cracks */}
      {cracks.map((crack, i) => (
        <View
          key={`sub-${i}`}
          style={[
            styles.crackLine,
            styles.subCrack,
            {
              transform: [{ rotate: `${parseFloat(crack.rotate) + 22.5}deg` }],
              width: crack.length * 0.6,
            },
          ]}
        />
      ))}
    </Animated.View>
  );
});

const ImpactFlash = React.memo(function ImpactFlash({
  origin,
}: {
  origin: { x: number; y: number };
}) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    scale.value = withTiming(3, { duration: 200, easing: Easing.out(Easing.cubic) });
    opacity.value = withDelay(50, withTiming(0, { duration: 150 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.impactFlash,
        animStyle,
        { left: origin.x - 50, top: origin.y - 50 },
      ]}
    />
  );
});

export const ShatteredGlass = React.memo(function ShatteredGlass({
  origin = { x: SCREEN_WIDTH / 2, y: SCREEN_HEIGHT / 2 },
  onComplete,
  enableHaptics = true,
}: ShatteredGlassProps) {
  const [shards] = useState(() => generateShards(origin));
  const [finishedCount, setFinishedCount] = useState(0);

  useEffect(() => {
    // Trigger haptic feedback
    if (enableHaptics) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      // Secondary vibration after short delay
      setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      }, 100);
    }
  }, [enableHaptics]);

  const handleShardFinish = () => {
    setFinishedCount((prev) => {
      const newCount = prev + 1;
      if (newCount >= shards.length && onComplete) {
        onComplete();
      }
      return newCount;
    });
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Initial impact flash */}
      <ImpactFlash origin={origin} />

      {/* Crack pattern */}
      <CrackPattern origin={origin} />

      {/* Flying shards */}
      {shards.map((shard, index) => (
        <GlassShard
          key={shard.id}
          shard={shard}
          onFinish={index === 0 ? handleShardFinish : undefined}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  shard: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  shardInner: {
    width: '100%',
    height: '100%',
    backgroundColor: 'rgba(200, 220, 255, 0.6)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    transform: [{ rotate: '45deg' }],
    overflow: 'hidden',
  },
  shardHighlight: {
    position: 'absolute',
    top: '10%',
    left: '10%',
    width: '30%',
    height: '60%',
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    transform: [{ rotate: '-30deg' }],
  },
  crackContainer: {
    position: 'absolute',
    width: 150,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
  },
  crackLine: {
    position: 'absolute',
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    transformOrigin: 'left center',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
  subCrack: {
    height: 1,
    opacity: 0.6,
  },
  impactFlash: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 30,
  },
});

export default ShatteredGlass;
