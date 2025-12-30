// GameFeed Design System - Typography
// Modern sans (Inter / SF Pro), store tydelige tall for score/timer

import { Platform, TextStyle, Dimensions, PixelRatio } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// Scale factor for responsive typography
const scale = SCREEN_WIDTH / 375; // Based on iPhone 12/13 width
const clampedScale = Math.min(Math.max(scale, 0.85), 1.15); // Clamp for readability

// Helper for responsive font sizing
const responsiveFontSize = (size: number): number => {
  const newSize = size * clampedScale;
  return Math.round(PixelRatio.roundToNearestPixel(newSize));
};

const fontFamily = Platform.select({
  ios: 'System',
  android: 'Roboto',
  default: 'System',
});

const fontFamilyMono = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'monospace',
});

export const typography = {
  // Headers - responsive scaling
  h1: {
    fontFamily,
    fontSize: responsiveFontSize(28),
    fontWeight: '700',
    lineHeight: responsiveFontSize(34),
    letterSpacing: -0.5,
  } as TextStyle,

  h2: {
    fontFamily,
    fontSize: responsiveFontSize(24),
    fontWeight: '600',
    lineHeight: responsiveFontSize(30),
    letterSpacing: -0.3,
  } as TextStyle,

  h3: {
    fontFamily,
    fontSize: responsiveFontSize(20),
    fontWeight: '600',
    lineHeight: responsiveFontSize(26),
    letterSpacing: -0.2,
  } as TextStyle,

  // Body - fixed for readability
  body: {
    fontFamily,
    fontSize: 16,
    fontWeight: '400',
    lineHeight: 24,
    letterSpacing: 0,
  } as TextStyle,

  bodyMedium: {
    fontFamily,
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 24,
    letterSpacing: 0,
  } as TextStyle,

  bodySemibold: {
    fontFamily,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 24,
    letterSpacing: 0,
  } as TextStyle,

  // Small text - min size for accessibility
  caption: {
    fontFamily,
    fontSize: Math.max(12, responsiveFontSize(12)),
    fontWeight: '400',
    lineHeight: Math.max(16, responsiveFontSize(16)),
    letterSpacing: 0.2,
  } as TextStyle,

  captionMedium: {
    fontFamily,
    fontSize: Math.max(12, responsiveFontSize(12)),
    fontWeight: '500',
    lineHeight: Math.max(16, responsiveFontSize(16)),
    letterSpacing: 0.2,
  } as TextStyle,

  // Score/Timer - Large prominent numbers (responsive)
  score: {
    fontFamily: fontFamilyMono,
    fontSize: responsiveFontSize(72),
    fontWeight: '700',
    lineHeight: responsiveFontSize(80),
    letterSpacing: -2,
  } as TextStyle,

  scoreMedium: {
    fontFamily: fontFamilyMono,
    fontSize: responsiveFontSize(48),
    fontWeight: '700',
    lineHeight: responsiveFontSize(56),
    letterSpacing: -1,
  } as TextStyle,

  timer: {
    fontFamily: fontFamilyMono,
    fontSize: responsiveFontSize(18),
    fontWeight: '600',
    lineHeight: responsiveFontSize(24),
    letterSpacing: 1,
  } as TextStyle,

  // Button text - fixed for touch targets
  button: {
    fontFamily,
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 20,
    letterSpacing: 0.3,
  } as TextStyle,

  buttonSmall: {
    fontFamily,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
    letterSpacing: 0.3,
  } as TextStyle,

  // Chip/Tag text
  chip: {
    fontFamily,
    fontSize: Math.max(11, responsiveFontSize(12)),
    fontWeight: '600',
    lineHeight: Math.max(14, responsiveFontSize(16)),
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  } as TextStyle,
} as const;

export type TypographyVariant = keyof typeof typography;
