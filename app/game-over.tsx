import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../src/context/ThemeContext';
import { useGamification } from '../src/context/GamificationContext';
import { spacing } from '../src/theme/spacing';
import { useHaptics } from '../src/hooks/useHaptics';
import { api } from '../src/api/client';

export default function GameOverScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { xp, streak } = useGamification();

  const params = useLocalSearchParams<{
    score: string;
    gameId: string;
    gameName: string;
    playerId: string;
    sessionId: string;
    gamesPlayed: string;
  }>();

  const score = parseInt(params.score || '0', 10);
  const gamesPlayed = parseInt(params.gamesPlayed || '1', 10);
  const gameName = params.gameName || 'Game';
  const xpEarned = Math.floor(score * 0.5 + 10);
  const progressPercent = xp.currentLevelXP / (xp.currentLevelXP + xp.xpToNextLevel);

  const [bestScore, setBestScore] = useState<number | null>(null);
  const [isNewBest, setIsNewBest] = useState(false);

  useEffect(() => {
    loadBestScore();
  }, []);

  const loadBestScore = async () => {
    try {
      const progress = await api.getProgress(params.playerId || 'player_demo');
      const gameScore = progress.bestScores.find((s) => s.gameId === params.gameId);
      if (gameScore) {
        setBestScore(gameScore.bestScore);
        setIsNewBest(score > gameScore.bestScore);
        if (score > gameScore.bestScore) {
          haptics.milestone();
        }
      } else {
        setIsNewBest(true);
        haptics.milestone();
      }
    } catch {
      setIsNewBest(score > 0);
    }
  };

  const handleNextGame = () => {
    haptics.buttonPress();
    router.back();
  };

  const handlePlayAgain = () => {
    haptics.buttonPress();
    router.back();
  };

  const handleTakeBreak = () => {
    haptics.lightTap();
    router.replace({
      pathname: '/chill-break',
      params: {
        gamesPlayed: gamesPlayed.toString(),
        sessionId: params.sessionId,
      },
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View
        style={[
          styles.content,
          { paddingTop: insets.top + spacing.lg, paddingBottom: insets.bottom + spacing.lg },
        ]}
      >
        <Text style={[styles.gameName, { color: colors.textSecondary }]}>{gameName}</Text>

        <View style={styles.scoreSection}>
          <Text style={[styles.scoreLabel, { color: colors.textTertiary }]}>Poeng</Text>
          <Text style={[styles.scoreValue, { color: colors.textPrimary }]}>
            {score.toLocaleString()}
          </Text>
          {isNewBest ? (
            <View style={[styles.badge, { backgroundColor: colors.accent.reward }]}>
              <Feather name="star" size={14} color="#FFF" />
              <Text style={styles.badgeText}>Ny rekord!</Text>
            </View>
          ) : bestScore !== null ? (
            <Text style={[styles.previousBest, { color: colors.textSecondary }]}
            >
              Beste: {bestScore.toLocaleString()}
            </Text>
          ) : null}
        </View>

        <View style={[styles.statsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>+{xpEarned}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Erfaring</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{xp.level}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Nivå</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: colors.border }]} />
          <View style={styles.statItem}>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}>{streak.current}</Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>På rad</Text>
          </View>
        </View>

        <View style={styles.progressSection}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: colors.textSecondary }]}>Nivå {xp.level}</Text>
            <Text style={[styles.progressValue, { color: colors.textPrimary }]}>
              {Math.round(progressPercent * 100)}%
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}
          >
            <View
              style={[
                styles.progressFill,
                { width: `${progressPercent * 100}%`, backgroundColor: colors.accent.primary },
              ]}
            />
          </View>
          <Text style={[styles.progressNext, { color: colors.textTertiary }]}
          >
            {xp.xpToNextLevel} igjen til nivå {xp.level + 1}
          </Text>
        </View>

        <Text style={[styles.gamesCounter, { color: colors.textTertiary }]}
        >
          Spill i dag: {gamesPlayed}
        </Text>

        <View style={styles.actions}>
          <Pressable
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: colors.accent.primary, opacity: pressed ? 0.9 : 1 },
            ]}
            onPress={handleNextGame}
          >
            <Feather name="play" size={20} color="#FFF" />
            <Text style={styles.primaryBtnText}>Neste spill</Text>
          </Pressable>

          <View style={styles.secondaryRow}>
            <Pressable
              style={({ pressed }) => [
                styles.secondaryBtn,
                { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={handlePlayAgain}
            >
              <Feather name="rotate-ccw" size={18} color={colors.textSecondary} />
              <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}
              >
                Spill igjen
              </Text>
            </Pressable>

            <Pressable
              style={({ pressed }) => [
                styles.secondaryBtn,
                { borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
              onPress={handleTakeBreak}
            >
              <Feather name="coffee" size={18} color={colors.textSecondary} />
              <Text style={[styles.secondaryBtnText, { color: colors.textSecondary }]}
              >
                Pause
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-between',
  },
  gameName: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  scoreSection: {
    alignItems: 'center',
    marginTop: spacing.md,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  scoreValue: {
    fontSize: 64,
    fontWeight: '800',
    letterSpacing: -1,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    marginTop: spacing.sm,
    gap: 6,
  },
  badgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
  },
  previousBest: {
    fontSize: 13,
    marginTop: spacing.sm,
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: spacing.lg,
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
  },
  progressSection: {
    marginTop: spacing.lg,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressNext: {
    fontSize: 12,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  gamesCounter: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  actions: {
    gap: 12,
    marginTop: spacing.md,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 14,
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 12,
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 6,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
