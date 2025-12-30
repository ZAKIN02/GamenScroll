// GameFeed Design System - Spacing
// Consistent spacing scale based on 4px grid

import { Dimensions, PixelRatio, Platform } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Screen size breakpoints
export const breakpoints = {
  small: 320,   // iPhone SE, small Androids
  medium: 375,  // iPhone 12/13/14
  large: 414,   // iPhone Plus/Max
  tablet: 768,  // iPad
} as const;

// Get current device size category
export const getDeviceSize = (): 'small' | 'medium' | 'large' | 'tablet' => {
  if (SCREEN_WIDTH >= breakpoints.tablet) return 'tablet';
  if (SCREEN_WIDTH >= breakpoints.large) return 'large';
  if (SCREEN_WIDTH >= breakpoints.medium) return 'medium';
  return 'small';
};

// Responsive value helper - scales based on screen width
export const responsive = (
  baseValue: number,
  options?: { min?: number; max?: number }
): number => {
  const scale = SCREEN_WIDTH / 375; // Base on iPhone 12/13 width
  let value = baseValue * scale;

  if (options?.min !== undefined) value = Math.max(value, options.min);
  if (options?.max !== undefined) value = Math.min(value, options.max);

  return Math.round(value);
};

// Normalize font size for consistent rendering
export const normalize = (size: number): number => {
  const scale = SCREEN_WIDTH / 375;
  const newSize = size * scale;

  if (Platform.OS === 'ios') {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  }
  return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 2;
};

// Minimum touch target size (44x44 points per Apple HIG)
export const minTouchTarget = 44;

// Screen dimensions
export const screen = {
  width: SCREEN_WIDTH,
  height: SCREEN_HEIGHT,
  isSmall: SCREEN_WIDTH < breakpoints.medium,
  isTablet: SCREEN_WIDTH >= breakpoints.tablet,
} as const;

export const spacing = {
  // Base units
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,

  // Semantic spacing
  screenPadding: 20,
  cardPadding: 16,
  buttonPadding: 16,
  chipPadding: 8,

  // Component-specific
  actionRailGap: 24,
  headerHeight: 56,
  footerHeight: 80,

  // Game canvas
  canvasTopOffset: 56,    // Header height
  canvasBottomOffset: 80, // Footer height
} as const;

// Border radius
export const borderRadius = {
  none: 0,
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  xxl: 24,
  full: 9999,
} as const;

// Shadows (for elevated surfaces)
export const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
} as const;

// Animation timings
export const animation = {
  // Base durations
  fast: 150,
  normal: 200,
  slow: 300,

  // Stagger timing for lists/sequences
  staggerBase: 100,    // Base delay before stagger starts
  staggerUnit: 50,     // Delay between each item

  // Entrance/Exit
  enterDuration: 400,
  exitDuration: 300,
  transitionDuration: 300,

  // Press interactions
  pressScale: 0.96,
  pressDuration: 100,
  releaseDuration: 150,

  // Spring configs (for reanimated)
  spring: {
    damping: 15,
    stiffness: 400,
  },
  springBouncy: {
    damping: 8,
    stiffness: 300,
  },
  springGentle: {
    damping: 20,
    stiffness: 200,
  },

  // Specific animations
  swipeTransition: 200,
  scoreCountUp: 1000,
  confetti: 2000,
  breathe: 4000,
  floatUp: 700,
  milestoneDelay: 800,
} as const;

export type SpacingKey = keyof typeof spacing;
export type BorderRadiusKey = keyof typeof borderRadius;
