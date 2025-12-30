import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  runOnJS,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';

export type ToastType = 'success' | 'warning' | 'error' | 'info';

interface ToastProps {
  message: string;
  type?: ToastType;
  visible: boolean;
  duration?: number;
  onHide?: () => void;
}

const toastConfig: Record<ToastType, { icon: keyof typeof Feather.glyphMap }> = {
  success: { icon: 'check-circle' },
  warning: { icon: 'alert-triangle' },
  error: { icon: 'x-circle' },
  info: { icon: 'info' },
};

export function Toast({
  message,
  type = 'info',
  visible,
  duration = 3000,
  onHide,
}: ToastProps) {
  const { colors } = useTheme();
  const translateY = useSharedValue(-100);
  const opacity = useSharedValue(0);

  const getColor = () => {
    switch (type) {
      case 'success':
        return colors.accent.success;
      case 'warning':
        return colors.accent.warning;
      case 'error':
        return colors.accent.error;
      default:
        return colors.accent.primary;
    }
  };

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, { damping: 15, stiffness: 150 });
      opacity.value = withSpring(1);

      // Auto-hide
      if (duration > 0 && onHide) {
        const timer = setTimeout(() => {
          translateY.value = withSpring(-100);
          opacity.value = withDelay(100, withSpring(0, {}, () => {
            runOnJS(onHide)();
          }));
        }, duration);

        return () => clearTimeout(timer);
      }
    } else {
      translateY.value = withSpring(-100);
      opacity.value = withSpring(0);
    }
  }, [visible, duration]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const config = toastConfig[type];
  const color = getColor();

  return (
    <Animated.View
      style={[
        styles.container,
        { backgroundColor: colors.surface, borderColor: colors.border },
        animatedStyle,
      ]}
      pointerEvents={visible ? 'auto' : 'none'}
    >
      <View style={[styles.indicator, { backgroundColor: color }]} />
      <Feather name={config.icon} size={20} color={color} />
      <Text style={[styles.message, { color: colors.textPrimary }]}>
        {message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 60,
    left: spacing.screenPadding,
    right: spacing.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: spacing.sm,
    zIndex: 1000,
  },
  indicator: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    borderTopLeftRadius: borderRadius.lg,
    borderBottomLeftRadius: borderRadius.lg,
  },
  message: {
    ...typography.body,
    flex: 1,
    marginLeft: spacing.xs,
  },
});
