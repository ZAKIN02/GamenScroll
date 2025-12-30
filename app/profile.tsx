import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Pressable,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

import { useTheme } from '../src/context/ThemeContext';
import { useGamification } from '../src/context/GamificationContext';
import { spacing } from '../src/theme/spacing';
import { api, type PlayerProgress } from '../src/api/client';
import { useHaptics } from '../src/hooks/useHaptics';

export default function ProfileScreen() {
  const { colors, chillMode, setChillMode, toggleTheme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const { xp, streak, achievements, dailyRewards } = useGamification();

  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [progress, setProgress] = useState<PlayerProgress | null>(null);

  useEffect(() => {
    loadProgress();
  }, []);

  const loadProgress = async () => {
    try {
      const data = await api.getProgress('player_demo');
      setProgress(data);
    } catch {
      setProgress({
        playerId: 'player_demo',
        totalGamesPlayed: 3,
        totalAttempts: 15,
        bestScores: [
          { gameId: 'tile-merge', bestScore: 450, attempts: 8 },
          { gameId: 'line-runner', bestScore: 320, attempts: 5 },
          { gameId: 'brick-break', bestScore: 280, attempts: 2 },
        ],
        streak: {
          current: streak.current,
          lastActiveDay: new Date().toISOString().slice(0, 10),
        },
      });
    }
  };

  const handleClose = () => {
    haptics.lightTap();
    router.back();
  };

  const handleChillModeToggle = (value: boolean) => {
    haptics.selection();
    setChillMode(value);
  };

  const handleNotificationsToggle = (value: boolean) => {
    haptics.selection();
    setNotificationsEnabled(value);
  };

  const handleThemeToggle = () => {
    haptics.selection();
    toggleTheme();
  };

  const progressPercent = xp.currentLevelXP / (xp.currentLevelXP + xp.xpToNextLevel);

  const { unlockedAchievements, totalAchievements } = useMemo(() => ({
    unlockedAchievements: achievements.filter(a => a.unlockedAt),
    totalAchievements: achievements.length,
  }), [achievements]);

  const claimedDaily = dailyRewards.filter(r => r.claimed).length;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={[styles.header, { paddingTop: insets.top + spacing.sm }]}
      >
        <Text style={[styles.title, { color: colors.textPrimary }]}>Profil</Text>
        <Pressable onPress={handleClose} hitSlop={12}>
          <Feather name="x" size={24} color={colors.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 40 }]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.levelBadge}>
            <View style={[styles.levelCircle, { backgroundColor: colors.accent.primary }]}
            >
              <Text style={styles.levelNumber}>{xp.level}</Text>
            </View>
            <View style={styles.levelInfo}>
              <Text style={[styles.levelLabel, { color: colors.textSecondary }]}>NIVÅ</Text>
              <Text style={[styles.totalXP, { color: colors.textPrimary }]}
              >
                {xp.total.toLocaleString()} Erfaring totalt
              </Text>
            </View>
          </View>

          <View style={styles.xpProgress}>
            <View style={styles.xpHeader}>
              <Text style={[styles.xpLabel, { color: colors.textSecondary }]}
              >
                Til nivå {xp.level + 1}
              </Text>
              <Text style={[styles.xpValue, { color: colors.accent.primary }]}
              >
                {xp.xpToNextLevel} igjen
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
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(249, 115, 22, 0.15)' }]}
            >
              <View style={styles.flameIcon} />
            </View>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}
            >
              {streak.current}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>På rad</Text>
            {streak.longest > 0 && (
              <Text style={[styles.statSub, { color: colors.textTertiary }]}
              >
                Beste: {streak.longest}
              </Text>
            )}
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(139, 92, 246, 0.15)' }]}
            >
              <Feather name="award" size={20} color="#8B5CF6" />
            </View>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}
            >
              {unlockedAchievements.length}/{totalAchievements}
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}
            >
              Merker
            </Text>
          </View>

          <View style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={[styles.statIconBg, { backgroundColor: 'rgba(20, 184, 166, 0.15)' }]}
            >
              <Feather name="gift" size={20} color="#14B8A6" />
            </View>
            <Text style={[styles.statValue, { color: colors.textPrimary }]}
            >
              {claimedDaily}/7
            </Text>
            <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Dager</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}
          >
            Innstillinger
          </Text>

          <View style={[styles.settingsCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.settingRow}>
              <View style={[styles.settingIconBg, { backgroundColor: colors.accent.primary + '20' }]}
              >
                <Feather name="moon" size={18} color={colors.accent.primary} />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingLabel, { color: colors.textPrimary }]}
                >
                  Rolig modus
                </Text>
                <Text style={[styles.settingDesc, { color: colors.textTertiary }]}
                >
                  Roligere farger
                </Text>
              </View>
              <Switch
                value={chillMode}
                onValueChange={handleChillModeToggle}
                trackColor={{ false: colors.border, true: colors.accent.primary }}
                thumbColor="#FFF"
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]}
            />

            <View style={styles.settingRow}>
              <View style={[styles.settingIconBg, { backgroundColor: '#F97316' + '20' }]}
              >
                <Feather name="bell" size={18} color="#F97316" />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingLabel, { color: colors.textPrimary }]}
                >
                  Påminnelser
                </Text>
                <Text style={[styles.settingDesc, { color: colors.textTertiary }]}
                >
                  Husk å spille
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={handleNotificationsToggle}
                trackColor={{ false: colors.border, true: colors.accent.primary }}
                thumbColor="#FFF"
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]}
            />

            <Pressable style={styles.settingRow} onPress={handleThemeToggle}>
              <View style={[styles.settingIconBg, { backgroundColor: '#8B5CF6' + '20' }]}
              >
                <Feather name={isDark ? 'moon' : 'sun'} size={18} color="#8B5CF6" />
              </View>
              <View style={styles.settingContent}>
                <Text style={[styles.settingLabel, { color: colors.textPrimary }]}
                >
                  {isDark ? 'Mørk modus' : 'Lys modus'}
                </Text>
                <Text style={[styles.settingDesc, { color: colors.textTertiary }]}
                >
                  Bytt tema
                </Text>
              </View>
              <Feather name="chevron-right" size={20} color={colors.textTertiary} />
            </Pressable>
          </View>
        </View>

        {progress && progress.bestScores.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}
            >
              Beste
            </Text>

            <View style={[styles.scoresCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              {progress.bestScores.slice(0, 3).map((score, index) => (
                <React.Fragment key={score.gameId}>
                  {index > 0 && (
                    <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  )}
                  <View style={styles.scoreRow}>
                    <View style={styles.scoreRank}>
                      <Text style={[styles.scoreRankText, { color: colors.textTertiary }]}
                      >
                        #{index + 1}
                      </Text>
                    </View>
                    <View style={styles.scoreInfo}>
                      <Text style={[styles.scoreName, { color: colors.textPrimary }]}
                      >
                        {formatGameName(score.gameId)}
                      </Text>
                      <Text style={[styles.scoreAttempts, { color: colors.textTertiary }]}
                      >
                        {score.attempts} ganger
                      </Text>
                    </View>
                    <Text style={[styles.scoreValue, { color: colors.accent.primary }]}
                    >
                      {score.bestScore.toLocaleString()}
                    </Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.textTertiary }]}
          >
            GamenScroll v1.0.0
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

function formatGameName(gameId: string): string {
  return gameId
    .replace(/-/g, ' ')
    .replace(/\b\w/g, c => c.toUpperCase());
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
  },
  heroCard: {
    padding: spacing.lg,
    borderRadius: 18,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  levelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  levelCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNumber: {
    color: '#FFF',
    fontSize: 24,
    fontWeight: '800',
  },
  levelInfo: {
    marginLeft: spacing.md,
  },
  levelLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  totalXP: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 2,
  },
  xpProgress: {
    marginTop: spacing.md,
  },
  xpHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  xpLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  xpValue: {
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
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  statCard: {
    flex: 1,
    padding: spacing.md,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  statIconBg: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  statSub: {
    fontSize: 10,
    marginTop: 2,
  },
  flameIcon: {
    width: 16,
    height: 20,
    backgroundColor: '#F97316',
    borderRadius: 8,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  section: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: spacing.md,
  },
  settingsCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  settingIconBg: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  settingDesc: {
    fontSize: 12,
    marginTop: 1,
  },
  divider: {
    height: 1,
    marginHorizontal: spacing.md,
  },
  scoresCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  scoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
  },
  scoreRank: {
    width: 32,
  },
  scoreRankText: {
    fontSize: 13,
    fontWeight: '600',
  },
  scoreInfo: {
    flex: 1,
  },
  scoreName: {
    fontSize: 14,
    fontWeight: '600',
  },
  scoreAttempts: {
    fontSize: 12,
    marginTop: 1,
  },
  scoreValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  footer: {
    alignItems: 'center',
    paddingTop: spacing.xl,
  },
  footerText: {
    fontSize: 12,
  },
});
