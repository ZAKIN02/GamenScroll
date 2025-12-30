import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ProgressRingProps {
  progress: number; // 0 to 1
  size?: number;
  strokeWidth?: number;
  animate?: boolean;
  duration?: number;
}

export function ProgressRing({
  progress,
  size = 40,
  strokeWidth = 3,
  animate = true,
  duration = 300,
}: ProgressRingProps) {
  const { colors } = useTheme();
  const animatedProgress = useSharedValue(animate ? 0 : progress);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (animate) {
      animatedProgress.value = withTiming(progress, {
        duration,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      animatedProgress.value = progress;
    }
  }, [progress, animate, duration]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - animatedProgress.value),
  }));

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        {/* Background circle */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.border}
          strokeWidth={strokeWidth}
          fill="transparent"
        />
        {/* Progress circle */}
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.accent.primary}
          strokeWidth={strokeWidth}
          fill="transparent"
          strokeDasharray={circumference}
          animatedProps={animatedProps}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
    </View>
  );
}

// Linear progress bar alternative
interface ProgressBarProps {
  progress: number;
  height?: number;
  animate?: boolean;
}

export function ProgressBar({
  progress,
  height = 4,
  animate = true,
}: ProgressBarProps) {
  const { colors } = useTheme();
  const animatedProgress = useSharedValue(animate ? 0 : progress);

  useEffect(() => {
    if (animate) {
      animatedProgress.value = withTiming(progress, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
    } else {
      animatedProgress.value = progress;
    }
  }, [progress, animate]);

  return (
    <View
      style={[
        styles.barContainer,
        { height, backgroundColor: colors.border },
      ]}
    >
      <Animated.View
        style={[
          styles.barFill,
          {
            backgroundColor: colors.accent.primary,
            width: `${Math.min(progress * 100, 100)}%`,
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  barContainer: {
    width: '100%',
    borderRadius: 2,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 2,
  },
});
