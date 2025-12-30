import React from 'react';
import { View, Text, StyleSheet, ViewStyle } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { borderRadius, spacing } from '../theme/spacing';
import { colors as themeColors } from '../theme/colors';

export type ChipCategory = 'puzzle' | 'reflex' | 'memory' | 'aim' | 'arcade';

interface ChipProps {
  category: ChipCategory;
  style?: ViewStyle;
}

const categoryLabels: Record<ChipCategory, string> = {
  puzzle: 'Puzzle',
  reflex: 'Reflex',
  memory: 'Memory',
  aim: 'Aim',
  arcade: 'Arcade',
};

export function Chip({ category, style }: ChipProps) {
  const { isDark } = useTheme();
  const categoryColor = themeColors.categories[category];

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: isDark
            ? `${categoryColor}20`
            : `${categoryColor}15`,
          borderColor: categoryColor,
        },
        style,
      ]}
    >
      <Text style={[styles.text, { color: categoryColor }]}>
        {categoryLabels[category]}
      </Text>
    </View>
  );
}

// Map game IDs to categories
export function getGameCategory(gameId: string): ChipCategory {
  const categoryMap: Record<string, ChipCategory> = {
    'reaction-tap': 'reflex',
    'one-tap-dodge': 'reflex',
    'aim-trainer': 'aim',
    'tile-merge': 'puzzle',
    'hextris': 'puzzle',
    'falling-blocks': 'puzzle',
    'minesweeper': 'puzzle',
    'tic-tac-toe': 'puzzle',
    'klotski': 'puzzle',
    'chimp-test': 'memory',
    'line-factory': 'puzzle',
    'pacman': 'arcade',
    'slither': 'arcade',
    'agar': 'arcade',
    'line-runner': 'arcade',
    'brick-break': 'arcade',
    'bounce-arena': 'arcade',
    'snake': 'arcade',
    'classic-pong': 'arcade',
    'mondri-pong': 'arcade',
    'pumpkin-catch': 'arcade',
    'sky-shooter': 'aim',
    'star-shooter': 'aim',
    'sky-jumper': 'reflex',
    'jump-tower': 'reflex',
    'flappy': 'reflex',
    'dino-run': 'reflex',
    'castle-fire': 'arcade',
  };
  return categoryMap[gameId] || 'arcade';
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    borderWidth: 1,
  },
  text: {
    ...typography.chip,
  },
});
