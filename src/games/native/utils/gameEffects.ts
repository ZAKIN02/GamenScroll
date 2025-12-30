/**
 * Game Effects Utilities
 *
 * Shared haptics, sounds, and visual effects for all games
 */

import * as Haptics from 'expo-haptics';
import { Animated, Easing } from 'react-native';

// Haptic feedback functions
export const haptics = {
  // Light tap - for regular interactions
  light: () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch (e) {
      // Silently fail on unsupported devices
    }
  },

  // Medium tap - for scoring points
  medium: () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {}
  },

  // Heavy tap - for game over or big events
  heavy: () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } catch (e) {}
  },

  // Success - for completing levels or achievements
  success: () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {}
  },

  // Warning - for close calls or low health
  warning: () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    } catch (e) {}
  },

  // Error - for game over or mistakes
  error: () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } catch (e) {}
  },

  // Selection - for UI selections
  selection: () => {
    try {
      Haptics.selectionAsync();
    } catch (e) {}
  },
};

// Animation presets
export const createPulseAnimation = (animValue: Animated.Value, minScale = 0.95, maxScale = 1.05, duration = 300) => {
  return Animated.loop(
    Animated.sequence([
      Animated.timing(animValue, {
        toValue: maxScale,
        duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(animValue, {
        toValue: minScale,
        duration,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      }),
    ])
  );
};

export const createBounceAnimation = (animValue: Animated.Value, toValue = 1, duration = 400) => {
  return Animated.spring(animValue, {
    toValue,
    friction: 3,
    tension: 100,
    useNativeDriver: true,
  });
};

export const createShakeAnimation = (animValue: Animated.Value, intensity = 10, duration = 50) => {
  return Animated.sequence([
    Animated.timing(animValue, { toValue: intensity, duration, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: -intensity, duration, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: intensity / 2, duration, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: -intensity / 2, duration, useNativeDriver: true }),
    Animated.timing(animValue, { toValue: 0, duration, useNativeDriver: true }),
  ]);
};

export const createFadeInAnimation = (animValue: Animated.Value, duration = 200) => {
  return Animated.timing(animValue, {
    toValue: 1,
    duration,
    easing: Easing.out(Easing.ease),
    useNativeDriver: true,
  });
};

export const createFadeOutAnimation = (animValue: Animated.Value, duration = 200) => {
  return Animated.timing(animValue, {
    toValue: 0,
    duration,
    easing: Easing.in(Easing.ease),
    useNativeDriver: true,
  });
};

export const createScorePopAnimation = (
  scaleValue: Animated.Value,
  opacityValue: Animated.Value,
  translateYValue: Animated.Value,
  onComplete?: () => void
) => {
  scaleValue.setValue(0);
  opacityValue.setValue(1);
  translateYValue.setValue(0);

  return Animated.parallel([
    Animated.sequence([
      Animated.spring(scaleValue, {
        toValue: 1.2,
        friction: 4,
        tension: 200,
        useNativeDriver: true,
      }),
      Animated.timing(scaleValue, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]),
    Animated.timing(translateYValue, {
      toValue: -50,
      duration: 800,
      easing: Easing.out(Easing.ease),
      useNativeDriver: true,
    }),
    Animated.sequence([
      Animated.delay(400),
      Animated.timing(opacityValue, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]),
  ]).start(onComplete);
};

// Color utilities
export const hexToRgba = (hex: string, alpha: number): string => {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
};

export const lightenColor = (hex: string, percent: number): string => {
  const num = parseInt(hex.slice(1), 16);
  const amt = Math.round(2.55 * percent);
  const R = Math.min(255, (num >> 16) + amt);
  const G = Math.min(255, ((num >> 8) & 0x00ff) + amt);
  const B = Math.min(255, (num & 0x0000ff) + amt);
  return `#${(0x1000000 + R * 0x10000 + G * 0x100 + B).toString(16).slice(1)}`;
};

// Random utilities
export const randomBetween = (min: number, max: number): number => {
  return Math.random() * (max - min) + min;
};

export const randomInt = (min: number, max: number): number => {
  return Math.floor(Math.random() * (max - min + 1)) + min;
};

export const randomFromArray = <T>(arr: T[]): T => {
  return arr[Math.floor(Math.random() * arr.length)];
};
