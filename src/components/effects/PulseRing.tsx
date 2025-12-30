import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

interface PulseRingProps {
  size?: number;
  color?: string;
  pulseCount?: number;
  duration?: number;
  children?: React.ReactNode;
}

function Ring({
  size,
  color,
  delay,
  duration,
}: {
  size: number;
  color: string;
  delay: number;
  duration: number;
}) {
  const scale = useSharedValue(0.8);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withRepeat(
        withTiming(2, { duration, easing: Easing.out(Easing.ease) }),
        -1,
        false
      )
    );

    opacity.value = withDelay(
      delay,
      withRepeat(
        withTiming(0, { duration, easing: Easing.out(Easing.ease) }),
        -1,
        false
      )
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.ring,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export function PulseRing({
  size = 100,
  color,
  pulseCount = 3,
  duration = 2000,
  children,
}: PulseRingProps) {
  const { colors } = useTheme();
  const ringColor = color || colors.accent.primary;

  return (
    <View style={[styles.container, { width: size * 2, height: size * 2 }]}>
      {/* Pulse rings */}
      {Array.from({ length: pulseCount }).map((_, i) => (
        <Ring
          key={i}
          size={size}
          color={ringColor}
          delay={(duration / pulseCount) * i}
          duration={duration}
        />
      ))}

      {/* Center content */}
      <View style={styles.centerContent}>{children}</View>
    </View>
  );
}

// Achievement burst effect
interface AchievementBurstProps {
  trigger: boolean;
  color?: string;
  size?: number;
  onComplete?: () => void;
}

export function AchievementBurst({
  trigger,
  color,
  size = 150,
  onComplete,
}: AchievementBurstProps) {
  const { colors } = useTheme();
  const burstColor = color || colors.accent.reward;

  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (trigger) {
      scale.value = 0;
      opacity.value = 0;
      rotation.value = 0;

      scale.value = withTiming(1.5, { duration: 600, easing: Easing.out(Easing.back()) });
      opacity.value = withTiming(1, { duration: 200 }, () => {
        opacity.value = withTiming(0, { duration: 400 });
      });
      rotation.value = withTiming(180, { duration: 600, easing: Easing.out(Easing.ease) });

      setTimeout(() => onComplete?.(), 600);
    }
  }, [trigger]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotation.value}deg` }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.burst,
        {
          width: size,
          height: size,
        },
        animatedStyle,
      ]}
      pointerEvents="none"
    >
      {/* Star rays */}
      {Array.from({ length: 8 }).map((_, i) => (
        <View
          key={i}
          style={[
            styles.ray,
            {
              backgroundColor: burstColor,
              transform: [{ rotate: `${i * 45}deg` }],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  ring: {
    position: 'absolute',
    borderWidth: 2,
  },
  centerContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  burst: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ray: {
    position: 'absolute',
    width: 4,
    height: '100%',
    borderRadius: 2,
    opacity: 0.8,
  },
});
