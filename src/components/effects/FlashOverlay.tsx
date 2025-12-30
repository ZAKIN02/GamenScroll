import React, { useEffect, useCallback, useRef, createContext, useContext, ReactNode } from 'react';
import { StyleSheet, ViewStyle } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

// ============================================================================
// FLASH OVERLAY - Visual impact feedback
// Full-screen color flash for hits, achievements, and important moments
// ============================================================================

interface FlashConfig {
  color?: string;          // Flash color (default: white)
  duration?: number;       // Total duration in ms (default: 150)
  intensity?: number;      // Max opacity 0-1 (default: 0.4)
  fadeIn?: number;         // Fade in percentage of duration (default: 0.2)
}

interface UseFlashReturn {
  flash: (config?: FlashConfig) => void;
  // Preset flash patterns
  flashWhite: () => void;
  flashGold: () => void;
  flashRed: () => void;
  flashGreen: () => void;
  flashCombo: (comboCount: number) => void;
}

export function useFlash(): UseFlashReturn {
  const { reducedMotion } = useTheme();

  const opacity = useSharedValue(0);
  const color = useSharedValue('rgba(255, 255, 255, 0)');
  const isFlashing = useRef(false);

  const flash = useCallback((config: FlashConfig = {}) => {
    // Respect accessibility preferences
    if (reducedMotion) return;

    // Allow stacking flashes for rapid gameplay
    const {
      color: flashColor = '#FFFFFF',
      duration = 150,
      intensity = 0.4,
      fadeIn = 0.2,
    } = config;

    const fadeInDuration = duration * fadeIn;
    const fadeOutDuration = duration * (1 - fadeIn);

    // Set color with intensity
    const r = parseInt(flashColor.slice(1, 3), 16);
    const g = parseInt(flashColor.slice(3, 5), 16);
    const b = parseInt(flashColor.slice(5, 7), 16);
    color.value = `rgba(${r}, ${g}, ${b}, ${intensity})`;

    // Animate opacity
    opacity.value = withSequence(
      withTiming(1, {
        duration: fadeInDuration,
        easing: Easing.out(Easing.cubic)
      }),
      withTiming(0, {
        duration: fadeOutDuration,
        easing: Easing.in(Easing.cubic)
      })
    );
  }, [reducedMotion, opacity, color]);

  // Preset flash patterns
  const flashWhite = useCallback(() => {
    flash({ color: '#FFFFFF', duration: 100, intensity: 0.35 });
  }, [flash]);

  const flashGold = useCallback(() => {
    flash({ color: '#F59E0B', duration: 200, intensity: 0.45 });
  }, [flash]);

  const flashRed = useCallback(() => {
    flash({ color: '#EF4444', duration: 150, intensity: 0.3 });
  }, [flash]);

  const flashGreen = useCallback(() => {
    flash({ color: '#10B981', duration: 150, intensity: 0.35 });
  }, [flash]);

  // Combo flash with escalating intensity
  const flashCombo = useCallback((comboCount: number) => {
    if (comboCount < 5) {
      flash({ color: '#14B8A6', duration: 100, intensity: 0.2 }); // Teal
    } else if (comboCount < 10) {
      flash({ color: '#F97316', duration: 120, intensity: 0.3 }); // Orange
    } else if (comboCount < 15) {
      flash({ color: '#F59E0B', duration: 150, intensity: 0.4 }); // Gold
    } else {
      flash({ color: '#EF4444', duration: 180, intensity: 0.5 }); // Red - legendary
    }
  }, [flash]);

  return {
    flash,
    flashWhite,
    flashGold,
    flashRed,
    flashGreen,
    flashCombo,
  };
}

// ============================================================================
// FLASH OVERLAY COMPONENT
// ============================================================================

interface FlashOverlayProps {
  children: ReactNode;
  style?: ViewStyle;
}

interface FlashContextValue extends UseFlashReturn {}

const FlashContext = createContext<FlashContextValue | undefined>(undefined);

export function FlashProvider({ children, style }: FlashOverlayProps) {
  const { reducedMotion } = useTheme();

  const opacity = useSharedValue(0);
  const backgroundColor = useSharedValue('rgba(255, 255, 255, 0)');

  const flash = useCallback((config: FlashConfig = {}) => {
    if (reducedMotion) return;

    const {
      color: flashColor = '#FFFFFF',
      duration = 150,
      intensity = 0.4,
      fadeIn = 0.2,
    } = config;

    const fadeInDuration = duration * fadeIn;
    const fadeOutDuration = duration * (1 - fadeIn);

    // Parse color and set with intensity
    let r = 255, g = 255, b = 255;
    if (flashColor.startsWith('#') && flashColor.length === 7) {
      r = parseInt(flashColor.slice(1, 3), 16);
      g = parseInt(flashColor.slice(3, 5), 16);
      b = parseInt(flashColor.slice(5, 7), 16);
    }

    backgroundColor.value = `rgba(${r}, ${g}, ${b}, ${intensity})`;

    opacity.value = withSequence(
      withTiming(1, { duration: fadeInDuration, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: fadeOutDuration, easing: Easing.in(Easing.cubic) })
    );
  }, [reducedMotion, opacity, backgroundColor]);

  const flashWhite = useCallback(() => {
    flash({ color: '#FFFFFF', duration: 100, intensity: 0.35 });
  }, [flash]);

  const flashGold = useCallback(() => {
    flash({ color: '#F59E0B', duration: 200, intensity: 0.45 });
  }, [flash]);

  const flashRed = useCallback(() => {
    flash({ color: '#EF4444', duration: 150, intensity: 0.3 });
  }, [flash]);

  const flashGreen = useCallback(() => {
    flash({ color: '#10B981', duration: 150, intensity: 0.35 });
  }, [flash]);

  const flashCombo = useCallback((comboCount: number) => {
    if (comboCount < 5) {
      flash({ color: '#14B8A6', duration: 100, intensity: 0.2 });
    } else if (comboCount < 10) {
      flash({ color: '#F97316', duration: 120, intensity: 0.3 });
    } else if (comboCount < 15) {
      flash({ color: '#F59E0B', duration: 150, intensity: 0.4 });
    } else {
      flash({ color: '#EF4444', duration: 180, intensity: 0.5 });
    }
  }, [flash]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    backgroundColor: backgroundColor.value,
  }));

  return (
    <FlashContext.Provider
      value={{ flash, flashWhite, flashGold, flashRed, flashGreen, flashCombo }}
    >
      {children}
      <Animated.View
        style={[styles.overlay, overlayStyle]}
        pointerEvents="none"
      />
    </FlashContext.Provider>
  );
}

export function useFlashContext(): FlashContextValue {
  const context = useContext(FlashContext);
  if (!context) {
    throw new Error('useFlashContext must be used within FlashProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
  },
});
