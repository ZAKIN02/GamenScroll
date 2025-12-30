// GameFeed Design System - Colors
// Premium minimalisme + playful micro-delight

export const colors = {
  // Dark Mode (Primary)
  dark: {
    background: '#0D1321',
    surface: '#1A1D26',
    surfaceElevated: '#242832',
    textPrimary: '#FFFFFF',
    textSecondary: '#8B93A8',
    textTertiary: '#5A6275',
    border: '#2A2F3C',
  },

  // Light Mode
  light: {
    background: '#F5F7FA',
    surface: '#FFFFFF',
    surfaceElevated: '#FFFFFF',
    textPrimary: '#1A1D26',
    textSecondary: '#6B7280',
    textTertiary: '#9CA3AF',
    border: '#E5E7EB',
  },

  // Accent Colors (same for both modes)
  accent: {
    primary: '#14B8A6',      // Teal - primary actions
    primaryHover: '#0D9488',
    reward: '#F59E0B',       // Amber - rewards, milestones
    rewardHover: '#D97706',
    error: '#EF4444',        // Red - only for critical errors
    success: '#22C55E',
    warning: '#F59E0B',
  },

  // Category Chips
  categories: {
    puzzle: '#8B5CF6',       // Violet
    reflex: '#F97316',       // Orange
    memory: '#06B6D4',       // Cyan
    aim: '#EC4899',          // Pink
    arcade: '#10B981',       // Emerald
  },

  // Overlays
  overlay: {
    dark: 'rgba(13, 19, 33, 0.8)',
    light: 'rgba(0, 0, 0, 0.5)',
  },
} as const;

export type ColorScheme = 'dark' | 'light';

export function getColors(scheme: ColorScheme) {
  return {
    ...colors[scheme],
    accent: colors.accent,
    categories: colors.categories,
    overlay: colors.overlay,
  };
}
