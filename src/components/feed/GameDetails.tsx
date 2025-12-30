import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { Chip, getGameCategory } from '../Chip';
import { spacing } from '../../theme/spacing';
import type { FeedGame } from '../../api/client';

interface GameDetailsProps {
  game: FeedGame | null;
  visible: boolean;
}

export const GameDetails = React.memo(function GameDetails({ game, visible }: GameDetailsProps) {
  const { colors, isDark } = useTheme();
  const opacity = useSharedValue(visible ? 1 : 0);

  useEffect(() => {
    opacity.value = withTiming(visible ? 1 : 0, { duration: 300 });
  }, [visible]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: interpolate(opacity.value, [0, 1], [10, 0]) }],
  }));

  if (!game) return null;

  const category = getGameCategory(game.gameId);
  // More transparent to be less intrusive during gameplay
  const cardColor = isDark ? 'rgba(13, 19, 33, 0.65)' : 'rgba(255, 255, 255, 0.8)';

  return (
    <Animated.View style={[styles.gameDetails, animStyle]}>
      <View style={[styles.card, { backgroundColor: cardColor, borderColor: colors.border }]}>
        <Text style={[styles.gameDetailsName, { color: colors.textPrimary }]}>
          {game.name}
        </Text>
        <View style={styles.row}>
          <Chip category={category} />
          {game.durationSeconds ? (
            <View style={styles.metaItem}>
              <Feather name="clock" size={12} color={colors.textSecondary} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]}>
                {game.durationSeconds}s
              </Text>
            </View>
          ) : null}
        </View>
        {game.description ? (
          <Text style={[styles.gameDescription, { color: colors.textSecondary }]} numberOfLines={2}>
            {game.description}
          </Text>
        ) : null}
        {(game.controls || game.orientation) ? (
          <View style={styles.metaRow}>
            {game.controls ? (
              <View style={styles.metaItem}>
                <Feather name="mouse-pointer" size={12} color={colors.textSecondary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>{game.controls}</Text>
              </View>
            ) : null}
            {game.orientation ? (
              <View style={styles.metaItem}>
                <Feather name="smartphone" size={12} color={colors.textSecondary} />
                <Text style={[styles.metaText, { color: colors.textSecondary }]}>{game.orientation}</Text>
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  gameDetails: {
    position: 'absolute',
    bottom: 150,
    left: spacing.lg,
    right: 70,
    zIndex: 10,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  gameDetailsName: {
    fontSize: 18,
    fontWeight: '700',
  },
  gameDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
