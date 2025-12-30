import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { borderRadius } from '../../theme/spacing';

interface GlassCardProps {
  children: React.ReactNode;
  intensity?: number;
  style?: ViewStyle;
  glowColor?: string;
  enableGlow?: boolean;
}

export function GlassCard({
  children,
  intensity = 20,
  style,
  glowColor,
  enableGlow = false,
}: GlassCardProps) {
  const { colors, isDark } = useTheme();
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.container, animatedStyle, style]}>
      {/* Glow effect */}
      {enableGlow && (
        <View
          style={[
            styles.glow,
            {
              backgroundColor: glowColor || colors.accent.primary,
              shadowColor: glowColor || colors.accent.primary,
            },
          ]}
        />
      )}

      {/* Glass effect */}
      <BlurView
        intensity={intensity}
        tint={isDark ? 'dark' : 'light'}
        style={styles.blur}
      >
        <View
          style={[
            styles.content,
            {
              backgroundColor: isDark
                ? 'rgba(26, 29, 38, 0.7)'
                : 'rgba(255, 255, 255, 0.7)',
              borderColor: isDark
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(0, 0, 0, 0.1)',
            },
          ]}
        >
          {children}
        </View>
      </BlurView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  blur: {
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  content: {
    borderWidth: 1,
    borderRadius: borderRadius.xl,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    width: 100,
    height: 100,
    borderRadius: 50,
    transform: [{ translateX: -50 }, { translateY: -50 }],
    opacity: 0.3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 40,
  },
});
