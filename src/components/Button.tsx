import React, { useCallback } from 'react';
import {
  Pressable,
  Text,
  StyleSheet,
  ViewStyle,
  TextStyle,
  ActivityIndicator,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  interpolateColor,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { borderRadius, spacing, minTouchTarget, animation } from '../theme/spacing';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

// Use standardized animation constants from theme
const PRESS_SCALE = animation.pressScale;
const SPRING_CONFIG = animation.spring;

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary';
export type ButtonSize = 'small' | 'medium' | 'large';

interface ButtonProps {
  children: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  style?: ViewStyle;
}

export function Button({
  children,
  onPress,
  variant = 'primary',
  size = 'medium',
  disabled = false,
  loading = false,
  fullWidth = false,
  style,
}: ButtonProps) {
  const { colors, isDark } = useTheme();

  // Animation values
  const scale = useSharedValue(1);
  const pressed = useSharedValue(0); // 0 = not pressed, 1 = pressed
  const brightness = useSharedValue(0); // For brightness overlay

  const handlePressIn = useCallback(() => {
    if (disabled || loading) return;

    // Scale down
    scale.value = withSpring(PRESS_SCALE, SPRING_CONFIG);

    // Pressed state for color changes
    pressed.value = withTiming(1, { duration: animation.pressDuration });

    // Brightness boost
    brightness.value = withTiming(1, { duration: animation.pressDuration });

    // Haptic on press-in
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [disabled, loading]);

  const handlePressOut = useCallback(() => {
    // Scale back
    scale.value = withSpring(1, SPRING_CONFIG);

    // Release pressed state
    pressed.value = withTiming(0, { duration: animation.releaseDuration });

    // Release brightness
    brightness.value = withTiming(0, { duration: animation.releaseDuration });

    // Haptic on release (subtle selection feedback)
    if (!disabled && !loading) {
      Haptics.selectionAsync();
    }
  }, [disabled, loading]);

  const handlePress = useCallback(() => {
    if (disabled || loading) return;
    onPress();
  }, [disabled, loading, onPress]);

  // Animated style for scale and brightness
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  // Animated overlay for brightness effect (primary buttons)
  const brightnessOverlayStyle = useAnimatedStyle(() => ({
    opacity: brightness.value * 0.15,
  }));

  // Animated border for secondary buttons
  const animatedBorderStyle = useAnimatedStyle(() => {
    if (variant !== 'secondary') return {};

    return {
      borderColor: interpolateColor(
        pressed.value,
        [0, 1],
        [colors.border, colors.accent.primary]
      ),
    };
  });

  // Animated background for tertiary buttons
  const animatedTertiaryBgStyle = useAnimatedStyle(() => {
    if (variant !== 'tertiary') return {};

    return {
      backgroundColor: interpolateColor(
        pressed.value,
        [0, 1],
        ['transparent', isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)']
      ),
    };
  });

  const getBackgroundColor = (): string => {
    if (disabled) return colors.textTertiary;

    switch (variant) {
      case 'primary':
        return colors.accent.primary;
      case 'secondary':
        return colors.surface;
      case 'tertiary':
        return 'transparent';
      default:
        return colors.accent.primary;
    }
  };

  const getTextColor = (): string => {
    if (disabled) return colors.textSecondary;

    switch (variant) {
      case 'primary':
        return '#FFFFFF';
      case 'secondary':
        return colors.textPrimary;
      case 'tertiary':
        return colors.accent.primary;
      default:
        return '#FFFFFF';
    }
  };

  const getBorderStyle = (): ViewStyle => {
    if (variant === 'secondary') {
      return {
        borderWidth: 1,
        borderColor: colors.border,
      };
    }
    return {};
  };

  const getSizeStyle = (): ViewStyle => {
    // Ensure all buttons meet minimum touch target (44pt)
    switch (size) {
      case 'small':
        return {
          minHeight: minTouchTarget,
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.md,
        };
      case 'medium':
        return {
          minHeight: minTouchTarget + 4,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
        };
      case 'large':
        return {
          minHeight: minTouchTarget + 12,
          paddingVertical: spacing.lg,
          paddingHorizontal: spacing.xl,
        };
      default:
        return {
          minHeight: minTouchTarget + 4,
          paddingVertical: spacing.md,
          paddingHorizontal: spacing.lg,
        };
    }
  };

  const getTextStyle = (): TextStyle => {
    return size === 'small' ? typography.buttonSmall : typography.button;
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled || loading}
      style={[
        styles.base,
        { backgroundColor: getBackgroundColor() },
        getBorderStyle(),
        getSizeStyle(),
        fullWidth && styles.fullWidth,
        animatedStyle,
        variant === 'secondary' && animatedBorderStyle,
        variant === 'tertiary' && animatedTertiaryBgStyle,
        style,
      ]}
    >
      {/* Brightness overlay for primary buttons */}
      {variant === 'primary' && !disabled && (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            styles.brightnessOverlay,
            brightnessOverlayStyle,
          ]}
          pointerEvents="none"
        />
      )}
      {loading ? (
        <ActivityIndicator color={getTextColor()} size="small" />
      ) : (
        <Text style={[getTextStyle(), { color: getTextColor() }]}>
          {children}
        </Text>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.lg,
    flexDirection: 'row',
    overflow: 'hidden', // Clip brightness overlay
  },
  fullWidth: {
    width: '100%',
  },
  brightnessOverlay: {
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.lg,
  },
});
