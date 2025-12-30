import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withDelay,
  Easing,
  runOnJS,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ChromaticAberrationProps {
  intensity?: 'subtle' | 'medium' | 'intense';
  onComplete?: () => void;
}

// Intensity configs for different levels
const INTENSITY_CONFIG = {
  subtle: { offset: 4, duration: 600, pulses: 1 },
  medium: { offset: 8, duration: 800, pulses: 2 },
  intense: { offset: 12, duration: 1000, pulses: 3 },
};

const ChromaticLayer = React.memo(function ChromaticLayer({
  color,
  offsetDirection,
  intensity,
  delay,
}: {
  color: string;
  offsetDirection: { x: number; y: number };
  intensity: 'subtle' | 'medium' | 'intense';
  delay: number;
}) {
  const config = INTENSITY_CONFIG[intensity];
  const offset = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Fade in
    opacity.value = withDelay(delay, withTiming(0.3, { duration: 100 }));

    // Create pulse sequence
    const pulseSequence: number[] = [];
    for (let i = 0; i < config.pulses; i++) {
      pulseSequence.push(config.offset);
      pulseSequence.push(0);
    }

    // Animate offset with pulses
    offset.value = withDelay(
      delay,
      withSequence(
        ...pulseSequence.map((val, index) =>
          withTiming(val, {
            duration: config.duration / (config.pulses * 2),
            easing: index % 2 === 0 ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
          })
        )
      )
    );

    // Fade out at end
    opacity.value = withDelay(
      delay + config.duration - 150,
      withTiming(0, { duration: 150 })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: offset.value * offsetDirection.x },
      { translateY: offset.value * offsetDirection.y },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.layer,
        animStyle,
        { backgroundColor: color },
      ]}
    />
  );
});

const CenterFlash = React.memo(function CenterFlash({
  intensity,
  onComplete,
}: {
  intensity: 'subtle' | 'medium' | 'intense';
  onComplete?: () => void;
}) {
  const config = INTENSITY_CONFIG[intensity];
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    // Expand from center
    scale.value = withSequence(
      withTiming(0.5, { duration: 100 }),
      withTiming(2.5, { duration: config.duration - 200, easing: Easing.out(Easing.cubic) }),
      withTiming(3, { duration: 100 })
    );

    // Flash opacity
    opacity.value = withSequence(
      withTiming(0.6, { duration: 100 }),
      withTiming(0.2, { duration: config.duration - 200 }),
      withTiming(0, { duration: 100 }, () => {
        if (onComplete) runOnJS(onComplete)();
      })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.centerFlash, animStyle]}>
      <View style={styles.flashInner} />
    </Animated.View>
  );
});

const ScanLines = React.memo(function ScanLines({
  intensity,
}: {
  intensity: 'subtle' | 'medium' | 'intense';
}) {
  const config = INTENSITY_CONFIG[intensity];
  const translateY = useSharedValue(-SCREEN_HEIGHT);
  const opacity = useSharedValue(0);

  useEffect(() => {
    opacity.value = withSequence(
      withTiming(0.15, { duration: 100 }),
      withDelay(config.duration - 200, withTiming(0, { duration: 100 }))
    );

    translateY.value = withTiming(SCREEN_HEIGHT, {
      duration: config.duration,
      easing: Easing.linear,
    });
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.scanLines, animStyle]}>
      {Array.from({ length: 20 }).map((_, i) => (
        <View key={i} style={styles.scanLine} />
      ))}
    </Animated.View>
  );
});

export const ChromaticAberration = React.memo(function ChromaticAberration({
  intensity = 'medium',
  onComplete,
}: ChromaticAberrationProps) {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Red channel - offset top-left */}
      <ChromaticLayer
        color="rgba(255, 0, 0, 1)"
        offsetDirection={{ x: -1, y: -0.5 }}
        intensity={intensity}
        delay={0}
      />

      {/* Green channel - offset center (stays) */}
      <ChromaticLayer
        color="rgba(0, 255, 0, 1)"
        offsetDirection={{ x: 0, y: 0 }}
        intensity={intensity}
        delay={30}
      />

      {/* Blue channel - offset bottom-right */}
      <ChromaticLayer
        color="rgba(0, 0, 255, 1)"
        offsetDirection={{ x: 1, y: 0.5 }}
        intensity={intensity}
        delay={60}
      />

      {/* Scanlines effect */}
      <ScanLines intensity={intensity} />

      {/* Center flash */}
      <CenterFlash intensity={intensity} onComplete={onComplete} />
    </View>
  );
});

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFillObject,
    mixBlendMode: 'screen',
  },
  centerFlash: {
    position: 'absolute',
    left: SCREEN_WIDTH / 2 - 100,
    top: SCREEN_HEIGHT / 2 - 100,
    width: 200,
    height: 200,
    justifyContent: 'center',
    alignItems: 'center',
  },
  flashInner: {
    width: '100%',
    height: '100%',
    borderRadius: 100,
    backgroundColor: 'rgba(255, 255, 255, 0.8)',
  },
  scanLines: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT,
  },
  scanLine: {
    height: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    marginBottom: Math.floor(SCREEN_HEIGHT / 20) - 2,
  },
});

export default ChromaticAberration;
