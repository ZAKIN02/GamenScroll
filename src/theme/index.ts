// GameFeed Design System - Theme Export

export { colors, getColors, type ColorScheme } from './colors';
export { typography, type TypographyVariant } from './typography';
export {
  spacing,
  borderRadius,
  shadows,
  animation,
  type SpacingKey,
  type BorderRadiusKey,
} from './spacing';

// Theme type for context
export interface Theme {
  colorScheme: 'dark' | 'light';
  colors: ReturnType<typeof import('./colors').getColors>;
}
