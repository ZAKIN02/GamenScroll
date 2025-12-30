import React, { useCallback, useRef, createContext, useContext, ReactNode } from 'react';
import {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
  Easing,
} from 'react-native-reanimated';
import Animated from 'react-native-reanimated';
import { StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';

// ============================================================================
// SCREEN SHAKE - Core game juice effect
// Creates impact feedback for hits, misses, and important moments
// ============================================================================

interface ShakeConfig {
  intensity?: number;      // Pixels of shake (default: 5)
  duration?: number;       // Total duration in ms (default: 200)
  frequency?: number;      // Shakes per duration (default: 4)
  decay?: boolean;         // Whether to decay intensity (default: true)
}

interface UseScreenShakeReturn {
  shake: (config?: ShakeConfig) => void;
  shakeStyle: ReturnType<typeof useAnimatedStyle>;
  // Preset shake patterns
  shakeLight: () => void;
  shakeMedium: () => void;
  shakeHeavy: () => void;
  shakeImpact: () => void;
  shakeComboBreak: () => void;
}

export function useScreenShake(): UseScreenShakeReturn {
  const { reducedMotion } = useTheme();

  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const isShaking = useRef(false);

  const shake = useCallback((config: ShakeConfig = {}) => {
    // Respect accessibility preferences
    if (reducedMotion) return;

    // Prevent shake overlap
    if (isShaking.current) return;
    isShaking.current = true;

    const {
      intensity = 5,
      duration = 200,
      frequency = 4,
      decay = true,
    } = config;

    const stepDuration = duration / (frequency * 2);

    // Generate shake sequence with optional decay
    const steps: number[] = [];
    for (let i = 0; i < frequency; i++) {
      const factor = decay ? 1 - (i / frequency) : 1;
      const magnitude = intensity * factor;

      // Alternate between positive and negative
      steps.push(magnitude * (Math.random() > 0.5 ? 1 : -1));
      steps.push(-magnitude * (Math.random() > 0.5 ? 1 : -1));
    }

    // Create animation sequence for X
    const xSequence = steps.map((step) =>
      withTiming(step, {
        duration: stepDuration,
        easing: Easing.out(Easing.cubic)
      })
    );
    xSequence.push(withSpring(0, { damping: 15, stiffness: 300 }));

    // Create animation sequence for Y (slightly different for natural feel)
    const ySequence = steps.map((step) =>
      withTiming(step * 0.6, {
        duration: stepDuration,
        easing: Easing.out(Easing.cubic)
      })
    );
    ySequence.push(withSpring(0, { damping: 15, stiffness: 300 }));

    translateX.value = withSequence(...xSequence);
    translateY.value = withSequence(...ySequence);

    // Reset flag after animation
    setTimeout(() => {
      isShaking.current = false;
    }, duration + 100);
  }, [reducedMotion, translateX, translateY]);

  const shakeStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
    ],
  }));

  // Preset shake patterns
  const shakeLight = useCallback(() => {
    shake({ intensity: 3, duration: 150, frequency: 3, decay: true });
  }, [shake]);

  const shakeMedium = useCallback(() => {
    shake({ intensity: 6, duration: 200, frequency: 4, decay: true });
  }, [shake]);

  const shakeHeavy = useCallback(() => {
    shake({ intensity: 10, duration: 300, frequency: 5, decay: true });
  }, [shake]);

  // Quick snap for impacts
  const shakeImpact = useCallback(() => {
    shake({ intensity: 8, duration: 100, frequency: 2, decay: false });
  }, [shake]);

  // Longer shake for combo break
  const shakeComboBreak = useCallback(() => {
    shake({ intensity: 4, duration: 400, frequency: 6, decay: true });
  }, [shake]);

  return {
    shake,
    shakeStyle,
    shakeLight,
    shakeMedium,
    shakeHeavy,
    shakeImpact,
    shakeComboBreak,
  };
}

// ============================================================================
// SCREEN SHAKE CONTEXT - For app-wide shake access
// ============================================================================

interface ScreenShakeContextValue {
  shake: (config?: ShakeConfig) => void;
  shakeLight: () => void;
  shakeMedium: () => void;
  shakeHeavy: () => void;
  shakeImpact: () => void;
  shakeComboBreak: () => void;
}

const ScreenShakeContext = createContext<ScreenShakeContextValue | undefined>(undefined);

interface ScreenShakeProviderProps {
  children: ReactNode;
  style?: ViewStyle;
}

export function ScreenShakeProvider({ children, style }: ScreenShakeProviderProps) {
  const {
    shake,
    shakeStyle,
    shakeLight,
    shakeMedium,
    shakeHeavy,
    shakeImpact,
    shakeComboBreak,
  } = useScreenShake();

  return (
    <ScreenShakeContext.Provider
      value={{ shake, shakeLight, shakeMedium, shakeHeavy, shakeImpact, shakeComboBreak }}
    >
      <Animated.View style={[styles.container, style, shakeStyle as any]}>
        {children}
      </Animated.View>
    </ScreenShakeContext.Provider>
  );
}

export function useScreenShakeContext(): ScreenShakeContextValue {
  const context = useContext(ScreenShakeContext);
  if (!context) {
    throw new Error('useScreenShakeContext must be used within ScreenShakeProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
