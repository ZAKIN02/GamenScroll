import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface AuroraBackgroundProps {
  intensity?: 'subtle' | 'normal' | 'vibrant';
  primaryColor?: string;
  secondaryColor?: string;
}

function MorphingBlob({
  color,
  size,
  position,
  duration,
  delay,
}: {
  color: string;
  size: number;
  position: { x: number; y: number };
  duration: number;
  delay: number;
}) {
  const progress = useSharedValue(0);
  const moveX = useSharedValue(0);
  const moveY = useSharedValue(0);

  useEffect(() => {
    // Morphing animation
    progress.value = withRepeat(
      withSequence(
        withTiming(1, { duration, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    // Floating movement
    moveX.value = withRepeat(
      withSequence(
        withTiming(30, { duration: duration * 1.5, easing: Easing.inOut(Easing.ease) }),
        withTiming(-30, { duration: duration * 1.5, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    moveY.value = withRepeat(
      withSequence(
        withTiming(-20, { duration: duration * 1.2, easing: Easing.inOut(Easing.ease) }),
        withTiming(20, { duration: duration * 1.2, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(progress.value, [0, 0.5, 1], [1, 1.3, 1]);
    const borderRadius1 = interpolate(progress.value, [0, 0.5, 1], [40, 60, 40]);
    const borderRadius2 = interpolate(progress.value, [0, 0.5, 1], [60, 40, 60]);

    return {
      transform: [
        { translateX: moveX.value + position.x },
        { translateY: moveY.value + position.y },
        { scale },
        { rotate: `${progress.value * 45}deg` },
      ],
      borderTopLeftRadius: `${borderRadius1}%`,
      borderTopRightRadius: `${borderRadius2}%`,
      borderBottomLeftRadius: `${borderRadius2}%`,
      borderBottomRightRadius: `${borderRadius1}%`,
    };
  });

  return (
    <Animated.View
      style={[
        styles.blob,
        {
          width: size,
          height: size,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export function AuroraBackground({
  intensity = 'subtle',
  primaryColor,
  secondaryColor,
}: AuroraBackgroundProps) {
  const { colors, chillMode, isDark } = useTheme();

  const color1 = primaryColor || colors.accent.primary;
  const color2 = secondaryColor || colors.accent.reward;

  const opacityMap = {
    subtle: 0.08,
    normal: 0.15,
    vibrant: 0.25,
  };

  // Reduce intensity in chill mode
  const opacity = chillMode ? opacityMap.subtle : opacityMap[intensity];

  const blobs = [
    {
      color: color1,
      size: SCREEN_WIDTH * 0.8,
      position: { x: -SCREEN_WIDTH * 0.2, y: -SCREEN_HEIGHT * 0.1 },
      duration: 8000,
      delay: 0,
    },
    {
      color: color2,
      size: SCREEN_WIDTH * 0.7,
      position: { x: SCREEN_WIDTH * 0.3, y: SCREEN_HEIGHT * 0.3 },
      duration: 10000,
      delay: 2000,
    },
    {
      color: color1,
      size: SCREEN_WIDTH * 0.5,
      position: { x: -SCREEN_WIDTH * 0.1, y: SCREEN_HEIGHT * 0.6 },
      duration: 7000,
      delay: 1000,
    },
  ];

  return (
    <View style={[styles.container, { opacity }]} pointerEvents="none">
      {blobs.map((blob, index) => (
        <MorphingBlob key={index} {...blob} />
      ))}

      {/* Gradient overlay for smoothness */}
      <View
        style={[
          styles.gradientOverlay,
          {
            backgroundColor: isDark ? '#0D1321' : '#F5F7FA',
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  blob: {
    position: 'absolute',
  },
  gradientOverlay: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.3,
  },
});
