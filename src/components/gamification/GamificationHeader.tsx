import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { DailyRewardsModal, DailyRewardButton } from './DailyRewards';
import { StreakBadge, StreakRiskBanner } from './StreakDisplay';
import { XPIndicator } from './XPBar';

interface GamificationHeaderProps {
  showRiskBanner?: boolean;
}

export function GamificationHeader({ showRiskBanner = true }: GamificationHeaderProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();
  const { isStreakAtRisk, useStreakFreeze, xp, combo } = useGamification();

  const [showDailyRewards, setShowDailyRewards] = useState(false);
  const [showRiskBannerState, setShowRiskBannerState] = useState(true);

  const handleOpenProfile = () => {
    haptics.buttonPress();
    router.push('/profile');
  };

  const handleUseFreeze = () => {
    haptics.streakFreeze();
    useStreakFreeze();
    setShowRiskBannerState(false);
  };

  return (
    <>
      <View style={styles.container}>
        {/* Left side - XP and Level */}
        <Pressable onPress={handleOpenProfile} style={styles.leftSection}>
          <XPIndicator />
        </Pressable>

        {/* Center - Streak */}
        <Pressable onPress={handleOpenProfile} style={styles.centerSection}>
          <StreakBadge />
        </Pressable>

        {/* Right side - Daily Rewards */}
        <View style={styles.rightSection}>
          <DailyRewardButton onPress={() => {
            haptics.buttonPress();
            setShowDailyRewards(true);
          }} />
        </View>
      </View>

      {/* Streak risk banner */}
      {showRiskBanner && isStreakAtRisk && showRiskBannerState && (
        <StreakRiskBanner
          onUseFreeze={handleUseFreeze}
          onDismiss={() => setShowRiskBannerState(false)}
        />
      )}

      {/* Daily rewards modal */}
      <DailyRewardsModal
        visible={showDailyRewards}
        onClose={() => setShowDailyRewards(false)}
      />
    </>
  );
}

// Compact header for during gameplay (minimally intrusive)
export function GameplayHeader() {
  const { colors } = useTheme();
  const { xp, combo, streak } = useGamification();

  return (
    <View style={[styles.gameplayHeader, { backgroundColor: colors.surface + '80' }]}>
      {/* Level indicator */}
      <View style={styles.gameplayItem}>
        <Text style={[styles.gameplayLabel, { color: colors.textSecondary }]}>Lv</Text>
        <Text style={[styles.gameplayValue, { color: colors.accent.primary }]}>
          {xp.level}
        </Text>
      </View>

      {/* Streak */}
      <View style={styles.gameplayItem}>
        <FlameIcon size={14} color="#F97316" />
        <Text style={[styles.gameplayValue, { color: colors.textPrimary }]}>
          {streak.current}
        </Text>
      </View>

      {/* Combo (only if active) */}
      {combo.current > 0 && (
        <View style={[styles.gameplayCombo, { backgroundColor: colors.accent.reward + '30' }]}>
          <Text style={[styles.gameplayComboText, { color: colors.accent.reward }]}>
            {combo.current}x
          </Text>
        </View>
      )}
    </View>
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
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.15,
          width: size * 0.35,
          height: size * 0.5,
          backgroundColor: '#FDE68A',
          borderRadius: size * 0.2,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  leftSection: {
    flex: 1,
    alignItems: 'flex-start',
  },
  centerSection: {
    flex: 1,
    alignItems: 'center',
  },
  rightSection: {
    flex: 1,
    alignItems: 'flex-end',
  },
  gameplayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    gap: spacing.md,
    alignSelf: 'flex-start',
  },
  gameplayItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  gameplayLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  gameplayValue: {
    fontSize: 13,
    fontWeight: '700',
  },
  gameplayCombo: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
  },
  gameplayComboText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
