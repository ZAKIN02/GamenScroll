import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Image } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withDelay,
  withSequence,
  FadeInDown,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';

// ============================================================================
// LEADERBOARD - Social comparison drives engagement
// Showing how users rank against others triggers competitive instincts
// ============================================================================

interface LeaderboardEntry {
  rank: number;
  playerId: string;
  displayName: string;
  avatarUrl?: string;
  score: number;
  level: number;
  streak: number;
  isCurrentUser: boolean;
}

interface LeaderboardProps {
  type: 'daily' | 'weekly' | 'allTime';
  onClose?: () => void;
}

export function Leaderboard({ type, onClose }: LeaderboardProps) {
  const { colors } = useTheme();
  const { xp, streak } = useGamification();

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadLeaderboard();
  }, [type]);

  const loadLeaderboard = async () => {
    setLoading(true);

    // Demo data - in production this would come from the API
    const demoEntries: LeaderboardEntry[] = [
      { rank: 1, playerId: '1', displayName: 'GameMaster99', score: 15420, level: 42, streak: 67, isCurrentUser: false },
      { rank: 2, playerId: '2', displayName: 'ProPlayer', score: 14850, level: 39, streak: 45, isCurrentUser: false },
      { rank: 3, playerId: '3', displayName: 'SpeedRunner', score: 13200, level: 35, streak: 32, isCurrentUser: false },
      { rank: 4, playerId: '4', displayName: 'NordicChamp', score: 12100, level: 31, streak: 28, isCurrentUser: false },
      { rank: 5, playerId: '5', displayName: 'ArcadeKing', score: 11500, level: 28, streak: 21, isCurrentUser: false },
      { rank: 6, playerId: 'demo', displayName: 'Du', score: xp.total, level: xp.level, streak: streak.current, isCurrentUser: true },
      { rank: 7, playerId: '7', displayName: 'CasualGamer', score: 9800, level: 24, streak: 14, isCurrentUser: false },
      { rank: 8, playerId: '8', displayName: 'NewPlayer42', score: 8500, level: 21, streak: 10, isCurrentUser: false },
      { rank: 9, playerId: '9', displayName: 'Beginner123', score: 7200, level: 18, streak: 7, isCurrentUser: false },
      { rank: 10, playerId: '10', displayName: 'JustStarted', score: 5000, level: 12, streak: 3, isCurrentUser: false },
    ];

    // Sort by score and assign ranks
    const sorted = demoEntries.sort((a, b) => b.score - a.score);
    sorted.forEach((entry, i) => {
      entry.rank = i + 1;
    });

    setEntries(sorted);
    setUserRank(sorted.find(e => e.isCurrentUser)?.rank ?? null);
    setLoading(false);
  };

  const getTypeLabel = () => {
    switch (type) {
      case 'daily': return 'I dag';
      case 'weekly': return 'Denne uken';
      case 'allTime': return 'Alle tider';
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={[styles.title, { color: colors.textPrimary }]}>Toppliste</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{getTypeLabel()}</Text>
        </View>
        {onClose && (
          <Pressable onPress={onClose} hitSlop={20}>
            <Feather name="x" size={24} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>

      {/* Type selector */}
      <View style={styles.typeSelector}>
        {(['daily', 'weekly', 'allTime'] as const).map((t) => (
          <Pressable
            key={t}
            style={[
              styles.typeButton,
              {
                backgroundColor: type === t ? colors.accent.primary : colors.surface,
                borderColor: type === t ? colors.accent.primary : colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.typeButtonText,
                { color: type === t ? '#FFF' : colors.textSecondary },
              ]}
            >
              {t === 'daily' ? 'Dag' : t === 'weekly' ? 'Uke' : 'Alle'}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Top 3 podium - Silver, Gold, Bronze arrangement */}
      <View style={styles.podium}>
        {entries.length > 1 && (
          <PodiumPosition
            key={entries[1].playerId}
            entry={entries[1]}
            position={2}
            delay={100}
          />
        )}
        {entries.length > 0 && (
          <PodiumPosition
            key={entries[0].playerId}
            entry={entries[0]}
            position={1}
            delay={0}
          />
        )}
        {entries.length > 2 && (
          <PodiumPosition
            key={entries[2].playerId}
            entry={entries[2]}
            position={3}
            delay={200}
          />
        )}
      </View>

      {/* Your rank highlight */}
      {userRank && userRank > 3 && (
        <View style={[styles.yourRank, { backgroundColor: colors.accent.primary + '15' }]}>
          <Text style={[styles.yourRankLabel, { color: colors.textSecondary }]}>Din plassering</Text>
          <Text style={[styles.yourRankNumber, { color: colors.accent.primary }]}>#{userRank}</Text>
        </View>
      )}

      {/* Full list */}
      <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
        {entries.slice(3).map((entry, index) => (
          <LeaderboardRow
            key={entry.playerId}
            entry={entry}
            delay={(index + 3) * 50}
          />
        ))}
      </ScrollView>
    </View>
  );
}

interface PodiumPositionProps {
  entry: LeaderboardEntry;
  position: 1 | 2 | 3;
  delay: number;
}

function PodiumPosition({ entry, position, delay }: PodiumPositionProps) {
  const { colors } = useTheme();

  const scale = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withSpring(1, { damping: 10, stiffness: 150 })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const heights = { 1: 120, 2: 100, 3: 80 };
  const medals = { 1: '#FFD700', 2: '#C0C0C0', 3: '#CD7F32' };

  return (
    <Animated.View
      style={[
        styles.podiumPosition,
        animatedStyle,
      ]}
    >
      {/* Avatar */}
      <View style={[styles.podiumAvatar, { borderColor: medals[position] }]}>
        <Text style={styles.podiumAvatarText}>
          {entry.displayName.charAt(0).toUpperCase()}
        </Text>
        {/* Medal */}
        <View style={[styles.medal, { backgroundColor: medals[position] }]}>
          <Text style={styles.medalText}>{position}</Text>
        </View>
      </View>

      {/* Name */}
      <Text
        style={[
          styles.podiumName,
          { color: entry.isCurrentUser ? colors.accent.primary : colors.textPrimary },
        ]}
        numberOfLines={1}
      >
        {entry.displayName}
      </Text>

      {/* Score */}
      <Text style={[styles.podiumScore, { color: colors.textSecondary }]}>
        {entry.score.toLocaleString()}
      </Text>

      {/* Pedestal */}
      <View
        style={[
          styles.pedestal,
          {
            backgroundColor: medals[position] + '30',
            height: heights[position],
          },
        ]}
      />
    </Animated.View>
  );
}

interface LeaderboardRowProps {
  entry: LeaderboardEntry;
  delay: number;
}

function LeaderboardRow({ entry, delay }: LeaderboardRowProps) {
  const { colors } = useTheme();

  return (
    <Animated.View
      entering={FadeInDown.delay(delay).springify()}
      style={[
        styles.row,
        {
          backgroundColor: entry.isCurrentUser ? colors.accent.primary + '15' : colors.surface,
          borderColor: entry.isCurrentUser ? colors.accent.primary : colors.border,
        },
      ]}
    >
      {/* Rank */}
      <Text
        style={[
          styles.rowRank,
          { color: entry.isCurrentUser ? colors.accent.primary : colors.textSecondary },
        ]}
      >
        #{entry.rank}
      </Text>

      {/* Avatar */}
      <View style={[styles.rowAvatar, { backgroundColor: colors.background }]}>
        <Text style={[styles.rowAvatarText, { color: colors.textSecondary }]}>
          {entry.displayName.charAt(0).toUpperCase()}
        </Text>
      </View>

      {/* Info */}
      <View style={styles.rowInfo}>
        <Text
          style={[
            styles.rowName,
            { color: entry.isCurrentUser ? colors.accent.primary : colors.textPrimary },
          ]}
        >
          {entry.displayName}
        </Text>
        <View style={styles.rowStats}>
          <Text style={[styles.rowLevel, { color: colors.textTertiary }]}>
            Lv.{entry.level}
          </Text>
          <View style={styles.rowStreak}>
            <FlameIcon size={12} color="#F97316" />
            <Text style={[styles.rowStreakText, { color: colors.textTertiary }]}>
              {entry.streak}
            </Text>
          </View>
        </View>
      </View>

      {/* Score */}
      <Text style={[styles.rowScore, { color: colors.textPrimary }]}>
        {entry.score.toLocaleString()}
      </Text>
    </Animated.View>
  );
}

// Mini flame icon
function FlameIcon({ size, color }: { size: number; color: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: size * 0.7,
          height: size,
          backgroundColor: color,
          borderRadius: size * 0.35,
          borderTopLeftRadius: size * 0.1,
          borderTopRightRadius: size * 0.1,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    ...typography.h1,
  },
  subtitle: {
    ...typography.body,
  },
  typeSelector: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  typeButton: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
  },
  typeButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  podium: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'flex-end',
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.xl,
    height: 200,
  },
  podiumPosition: {
    alignItems: 'center',
    width: '30%',
  },
  podiumAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#2A2F3C',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    marginBottom: spacing.xs,
    zIndex: 1,
  },
  podiumAvatarText: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '700',
  },
  medal: {
    position: 'absolute',
    bottom: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  medalText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  podiumName: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
    textAlign: 'center',
  },
  podiumScore: {
    fontSize: 11,
    marginBottom: spacing.sm,
  },
  pedestal: {
    width: '100%',
    borderTopLeftRadius: borderRadius.md,
    borderTopRightRadius: borderRadius.md,
  },
  yourRank: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginBottom: spacing.md,
  },
  yourRankLabel: {
    fontSize: 14,
  },
  yourRankNumber: {
    fontSize: 24,
    fontWeight: '800',
  },
  list: {
    flex: 1,
    paddingHorizontal: spacing.lg,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    marginBottom: spacing.sm,
  },
  rowRank: {
    width: 40,
    fontSize: 14,
    fontWeight: '600',
  },
  rowAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.sm,
  },
  rowAvatarText: {
    fontSize: 16,
    fontWeight: '600',
  },
  rowInfo: {
    flex: 1,
  },
  rowName: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowStats: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: 2,
  },
  rowLevel: {
    fontSize: 11,
  },
  rowStreak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  rowStreakText: {
    fontSize: 11,
  },
  rowScore: {
    fontSize: 16,
    fontWeight: '700',
  },
});
