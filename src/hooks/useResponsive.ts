import { useState, useEffect, useCallback, useMemo } from 'react';
import { Dimensions, ScaledSize, useWindowDimensions } from 'react-native';
import { breakpoints, minTouchTarget } from '../theme/spacing';

export type DeviceSize = 'small' | 'medium' | 'large' | 'tablet';

interface ResponsiveValues {
  // Screen dimensions
  width: number;
  height: number;

  // Device categorization
  deviceSize: DeviceSize;
  isSmall: boolean;
  isTablet: boolean;
  isLandscape: boolean;

  // Responsive helpers
  responsive: (baseValue: number, options?: { min?: number; max?: number }) => number;
  fontSize: (size: number) => number;

  // Touch targets
  minTouchTarget: number;

  // Layout helpers
  canvasHeight: (headerHeight: number, footerHeight: number, insetTop: number, insetBottom: number) => number;
}

export function useResponsive(): ResponsiveValues {
  const { width, height } = useWindowDimensions();

  const deviceSize = useMemo((): DeviceSize => {
    if (width >= breakpoints.tablet) return 'tablet';
    if (width >= breakpoints.large) return 'large';
    if (width >= breakpoints.medium) return 'medium';
    return 'small';
  }, [width]);

  const isSmall = deviceSize === 'small';
  const isTablet = deviceSize === 'tablet';
  const isLandscape = width > height;

  // Responsive scaling function
  const responsive = useCallback((
    baseValue: number,
    options?: { min?: number; max?: number }
  ): number => {
    const scale = width / 375; // Base on iPhone 12/13 width
    let value = baseValue * scale;

    if (options?.min !== undefined) value = Math.max(value, options.min);
    if (options?.max !== undefined) value = Math.min(value, options.max);

    return Math.round(value);
  }, [width]);

  // Font size scaling with accessibility in mind
  const fontSize = useCallback((size: number): number => {
    const scale = width / 375;
    // Clamp scaling to prevent fonts from getting too small or too large
    const clampedScale = Math.min(Math.max(scale, 0.85), 1.3);
    return Math.round(size * clampedScale);
  }, [width]);

  // Calculate available canvas height
  const canvasHeight = useCallback((
    headerHeight: number,
    footerHeight: number,
    insetTop: number,
    insetBottom: number
  ): number => {
    return height - (insetTop + headerHeight) - (footerHeight + insetBottom);
  }, [height]);

  return {
    width,
    height,
    deviceSize,
    isSmall,
    isTablet,
    isLandscape,
    responsive,
    fontSize,
    minTouchTarget,
    canvasHeight,
  };
}

// Responsive breakpoint values helper
export function useBreakpointValue<T>(values: {
  small?: T;
  medium?: T;
  large?: T;
  tablet?: T;
  default: T;
}): T {
  const { deviceSize } = useResponsive();

  return values[deviceSize] ?? values.default;
}

// Hook for handling orientation changes
export function useOrientation() {
  const { width, height } = useWindowDimensions();

  return {
    isLandscape: width > height,
    isPortrait: height > width,
    orientation: width > height ? 'landscape' : 'portrait' as const,
  };
}
