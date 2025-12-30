import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';

// Animated Heart (favorite/bookmark)
interface AnimatedHeartProps {
  filled: boolean;
  size?: number;
  onToggle?: () => void;
}

export function AnimatedHeart({ filled, size = 24, onToggle }: AnimatedHeartProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const rotation = useSharedValue(0);

  useEffect(() => {
    if (filled) {
      scale.value = withSequence(
        withSpring(1.3, { damping: 5 }),
        withSpring(1, { damping: 8 })
      );
      rotation.value = withSequence(
        withTiming(-10, { duration: 100 }),
        withTiming(10, { duration: 100 }),
        withTiming(0, { duration: 100 })
      );
    }
  }, [filled]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }, { rotate: `${rotation.value}deg` }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Feather
        name={filled ? 'heart' : 'heart'}
        size={size}
        color={filled ? colors.accent.reward : colors.textSecondary}
        style={{ opacity: filled ? 1 : 0.7 }}
      />
      {filled && (
        <View
          style={[
            styles.heartFill,
            {
              width: size * 0.5,
              height: size * 0.5,
              backgroundColor: colors.accent.reward,
              borderRadius: size * 0.25,
              left: size * 0.25,
              top: size * 0.3,
            },
          ]}
        />
      )}
    </Animated.View>
  );
}

// Bouncing Arrow (swipe hint)
interface BouncingArrowProps {
  direction?: 'up' | 'down' | 'left' | 'right';
  size?: number;
  color?: string;
}

export function BouncingArrow({
  direction = 'up',
  size = 24,
  color,
}: BouncingArrowProps) {
  const { colors } = useTheme();
  const bounce = useSharedValue(0);

  const iconName = {
    up: 'chevron-up',
    down: 'chevron-down',
    left: 'chevron-left',
    right: 'chevron-right',
  }[direction] as keyof typeof Feather.glyphMap;

  useEffect(() => {
    bounce.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = direction === 'up' || direction === 'down' ? bounce.value : 0;
    const translateX = direction === 'left' || direction === 'right' ? bounce.value : 0;

    return {
      transform: [{ translateY }, { translateX }],
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <Feather
        name={iconName}
        size={size}
        color={color || colors.textTertiary}
      />
    </Animated.View>
  );
}

// Spinning Star (loading/reward)
interface SpinningStarProps {
  size?: number;
  color?: string;
  speed?: 'slow' | 'normal' | 'fast';
}

export function SpinningStar({ size = 24, color, speed = 'normal' }: SpinningStarProps) {
  const { colors } = useTheme();
  const rotation = useSharedValue(0);
  const scale = useSharedValue(1);

  const speedMap = { slow: 3000, normal: 2000, fast: 1000 };

  useEffect(() => {
    rotation.value = withRepeat(
      withTiming(360, { duration: speedMap[speed], easing: Easing.linear }),
      -1,
      false
    );

    scale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: speedMap[speed] / 2 }),
        withTiming(1, { duration: speedMap[speed] / 2 })
      ),
      -1,
      false
    );
  }, [speed]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }, { scale: scale.value }],
  }));

  return (
    <Animated.View style={animatedStyle}>
      <Feather name="star" size={size} color={color || colors.accent.reward} />
    </Animated.View>
  );
}

// Pulsing Circle (focus indicator)
interface PulsingCircleProps {
  size?: number;
  color?: string;
  children?: React.ReactNode;
}

export function PulsingCircle({ size = 60, color, children }: PulsingCircleProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.3);

  useEffect(() => {
    scale.value = withRepeat(
      withSequence(
        withTiming(1.15, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    opacity.value = withRepeat(
      withSequence(
        withTiming(0.5, { duration: 1000 }),
        withTiming(0.2, { duration: 1000 })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const circleColor = color || colors.accent.primary;

  return (
    <View style={[styles.pulsingContainer, { width: size * 1.5, height: size * 1.5 }]}>
      <Animated.View
        style={[
          styles.pulsingCircle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: circleColor,
          },
          animatedStyle,
        ]}
      />
      <View style={styles.pulsingContent}>{children}</View>
    </View>
  );
}

// Score Pop (when gaining points)
interface ScorePopProps {
  value: number;
  trigger: boolean;
  color?: string;
}

export function ScorePop({ value, trigger, color }: ScorePopProps) {
  const { colors } = useTheme();
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.5);

  useEffect(() => {
    if (trigger && value !== 0) {
      translateY.value = 0;
      opacity.value = 0;
      scale.value = 0.5;

      scale.value = withSpring(1, { damping: 8 });
      opacity.value = withTiming(1, { duration: 100 });
      translateY.value = withTiming(-30, { duration: 600 }, () => {
        opacity.value = withTiming(0, { duration: 200 });
      });
    }
  }, [trigger, value]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    opacity: opacity.value,
  }));

  if (!trigger) return null;

  return (
    <Animated.Text
      style={[
        styles.scorePop,
        {
          color: value > 0 ? (color || colors.accent.success) : colors.accent.error,
        },
        animatedStyle,
      ]}
    >
      {value > 0 ? '+' : ''}{value}
    </Animated.Text>
  );
}

const styles = StyleSheet.create({
  heartFill: {
    position: 'absolute',
  },
  pulsingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pulsingCircle: {
    position: 'absolute',
  },
  pulsingContent: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scorePop: {
    position: 'absolute',
    fontSize: 24,
    fontWeight: 'bold',
  },
});
