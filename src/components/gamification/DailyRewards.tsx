import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  withDelay,
  withRepeat,
  Easing,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useGamification, DailyReward } from '../../context/GamificationContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface DailyRewardsModalProps {
  visible: boolean;
  onClose: () => void;
}

export function DailyRewardsModal({ visible, onClose }: DailyRewardsModalProps) {
  const { colors, isDark } = useTheme();
  const { dailyRewards, dailyRewardDay, claimDailyReward, canClaimDailyReward, streak } = useGamification();
  const haptics = useHaptics();

  const [claiming, setClaiming] = useState(false);
  const [claimedReward, setClaimedReward] = useState<DailyReward | null>(null);

  const containerScale = useSharedValue(0.9);
  const containerOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      containerOpacity.value = withTiming(1, { duration: 200 });
      containerScale.value = withSpring(1, { damping: 15, stiffness: 200 });
    } else {
      containerOpacity.value = withTiming(0, { duration: 150 });
      containerScale.value = withTiming(0.9, { duration: 150 });
    }
  }, [visible]);

  const handleClaim = async () => {
    if (!canClaimDailyReward || claiming) return;

    setClaiming(true);
    haptics.milestone();

    const reward = await claimDailyReward();
    if (reward) {
      setClaimedReward(reward);
      setTimeout(() => {
        setClaiming(false);
        setClaimedReward(null);
      }, 2000);
    } else {
      setClaiming(false);
    }
  };

  const containerStyle = useAnimatedStyle(() => ({
    opacity: containerOpacity.value,
    transform: [{ scale: containerScale.value }],
  }));

  const getRewardIcon = (type: DailyReward['type']) => {
    switch (type) {
      case 'xp': return 'zap';
      case 'freeze': return 'shield';
      case 'mystery': return 'gift';
      case 'multiplier': return 'trending-up';
      default: return 'star';
    }
  };

  const getRewardColor = (type: DailyReward['type'], isCurrent: boolean) => {
    if (!isCurrent) return colors.textTertiary;
    switch (type) {
      case 'xp': return colors.accent.primary;
      case 'freeze': return '#3B82F6';
      case 'mystery': return '#8B5CF6';
      case 'multiplier': return colors.accent.reward;
      default: return colors.accent.primary;
    }
  };

  const getRewardLabel = (reward: DailyReward) => {
    switch (reward.type) {
      case 'xp': return `${reward.amount} XP`;
      case 'freeze': return 'Freeze';
      case 'mystery': return '???';
      case 'multiplier': return `${reward.amount}x XP`;
      default: return '';
    }
  };

  return (
    <Modal visible={visible} transparent animationType="none">
      <Pressable style={styles.backdrop} onPress={onClose}>
        <BlurView intensity={isDark ? 50 : 30} style={StyleSheet.absoluteFill} tint={isDark ? 'dark' : 'light'} />

        <Animated.View style={[styles.container, containerStyle]}>
          <View style={[styles.card, { backgroundColor: colors.surface }]}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                Daglige Belonninger
              </Text>
              <Pressable onPress={onClose} hitSlop={20}>
                <Feather name="x" size={24} color={colors.textSecondary} />
              </Pressable>
            </View>

            {/* Streak info */}
            <View style={[styles.streakBanner, { backgroundColor: colors.accent.reward + '20' }]}>
              <Feather name="zap" size={20} color={colors.accent.reward} />
              <Text style={[styles.streakText, { color: colors.accent.reward }]}>
                {streak.current} dagers streak - Fortsett for bedre belonninger!
              </Text>
            </View>

            {/* Rewards grid */}
            <View style={styles.rewardsGrid}>
              {dailyRewards.map((reward, index) => {
                const isToday = reward.day === dailyRewardDay;
                const isPast = reward.day < dailyRewardDay || reward.claimed;
                const isFuture = reward.day > dailyRewardDay;
                const rewardColor = getRewardColor(reward.type, isToday);

                return (
                  <RewardDay
                    key={reward.day}
                    day={reward.day}
                    type={reward.type}
                    amount={reward.amount}
                    isToday={isToday}
                    isPast={isPast}
                    isFuture={isFuture}
                    isClaimed={reward.claimed}
                    color={rewardColor}
                    icon={getRewardIcon(reward.type)}
                    label={getRewardLabel(reward)}
                    index={index}
                  />
                );
              })}
            </View>

            {/* Claim button */}
            <Pressable
              onPress={handleClaim}
              disabled={!canClaimDailyReward || claiming}
              style={[
                styles.claimButton,
                {
                  backgroundColor: canClaimDailyReward ? colors.accent.primary : colors.border,
                  opacity: claiming ? 0.7 : 1,
                },
              ]}
            >
              {claiming ? (
                <Text style={styles.claimText}>Apner...</Text>
              ) : canClaimDailyReward ? (
                <>
                  <Feather name="gift" size={20} color="#FFF" />
                  <Text style={styles.claimText}>Krev belonning</Text>
                </>
              ) : (
                <>
                  <Feather name="check" size={20} color="#FFF" />
                  <Text style={styles.claimText}>Kom tilbake i morgen!</Text>
                </>
              )}
            </Pressable>

            {/* Footer hint */}
            <Text style={[styles.hint, { color: colors.textTertiary }]}>
              Logg inn hver dag for a fa bedre belonninger
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

interface RewardDayProps {
  day: number;
  type: DailyReward['type'];
  amount: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isClaimed: boolean;
  color: string;
  icon: string;
  label: string;
  index: number;
}

function RewardDay({
  day,
  type,
  isToday,
  isPast,
  isFuture,
  isClaimed,
  color,
  icon,
  label,
  index,
}: RewardDayProps) {
  const { colors } = useTheme();

  const scale = useSharedValue(0);
  const pulse = useSharedValue(1);
  const shine = useSharedValue(-100);

  useEffect(() => {
    // Entrance animation
    scale.value = withDelay(
      index * 50,
      withSpring(1, { damping: 12, stiffness: 150 })
    );

    // Pulse animation for today
    if (isToday && !isClaimed) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 1000, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );

      // Shine effect
      shine.value = withRepeat(
        withSequence(
          withTiming(-100, { duration: 0 }),
          withDelay(2000, withTiming(100, { duration: 600, easing: Easing.inOut(Easing.ease) }))
        ),
        -1,
        false
      );
    }
  }, [isToday, isClaimed]);

  const containerStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value * pulse.value }],
  }));

  const shineStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shine.value }],
  }));

  const isMystery = type === 'mystery';

  return (
    <Animated.View style={[styles.rewardDay, containerStyle]}>
      <View
        style={[
          styles.rewardDayInner,
          {
            backgroundColor: isToday
              ? `${color}15`
              : isPast
              ? colors.surface
              : colors.background,
            borderColor: isToday ? color : colors.border,
            borderWidth: isToday ? 2 : 1,
            opacity: isFuture ? 0.5 : 1,
          },
        ]}
      >
        {/* Shine effect for today */}
        {isToday && !isClaimed && (
          <Animated.View style={[styles.shine, shineStyle]} />
        )}

        {/* Day number */}
        <Text
          style={[
            styles.dayNumber,
            { color: isToday ? color : colors.textSecondary },
          ]}
        >
          Dag {day}
        </Text>

        {/* Icon */}
        <View
          style={[
            styles.rewardIcon,
            { backgroundColor: isClaimed ? colors.accent.success + '20' : `${color}20` },
          ]}
        >
          {isClaimed ? (
            <Feather name="check" size={24} color={colors.accent.success} />
          ) : (
            <Feather
              name={icon as keyof typeof Feather.glyphMap}
              size={24}
              color={color}
            />
          )}
        </View>

        {/* Label */}
        <Text
          style={[
            styles.rewardLabel,
            {
              color: isClaimed ? colors.textTertiary : isToday ? color : colors.textSecondary,
            },
          ]}
        >
          {isClaimed ? 'Hentet' : isMystery && isFuture ? '???' : label}
        </Text>

        {/* Special day indicator */}
        {day === 7 && (
          <View style={[styles.specialBadge, { backgroundColor: colors.accent.reward }]}>
            <Text style={styles.specialText}>BONUS</Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

// Compact daily reward button for header/feed
interface DailyRewardButtonProps {
  onPress: () => void;
}

export function DailyRewardButton({ onPress }: DailyRewardButtonProps) {
  const { colors } = useTheme();
  const { canClaimDailyReward, dailyRewardDay } = useGamification();

  const pulse = useSharedValue(1);
  const glow = useSharedValue(0);

  useEffect(() => {
    if (canClaimDailyReward) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 800 }),
          withTiming(1, { duration: 800 })
        ),
        -1,
        true
      );

      glow.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 1000 }),
          withTiming(0.3, { duration: 1000 })
        ),
        -1,
        true
      );
    } else {
      pulse.value = withSpring(1);
      glow.value = withTiming(0);
    }
  }, [canClaimDailyReward]);

  const buttonStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glow.value,
  }));

  return (
    <Pressable onPress={onPress}>
      <Animated.View style={[styles.dailyButton, buttonStyle]}>
        {/* Glow effect */}
        {canClaimDailyReward && (
          <Animated.View
            style={[
              styles.dailyGlow,
              glowStyle,
              { backgroundColor: colors.accent.reward },
            ]}
          />
        )}

        <View
          style={[
            styles.dailyButtonInner,
            {
              backgroundColor: canClaimDailyReward ? colors.accent.reward : colors.surface,
              borderColor: canClaimDailyReward ? colors.accent.reward : colors.border,
            },
          ]}
        >
          <Feather
            name="gift"
            size={18}
            color={canClaimDailyReward ? '#FFF' : colors.textSecondary}
          />
          {canClaimDailyReward && (
            <View style={styles.dailyBadge}>
              <Text style={styles.dailyBadgeText}>!</Text>
            </View>
          )}
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    width: SCREEN_WIDTH * 0.9,
    maxWidth: 400,
  },
  card: {
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h2,
  },
  streakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: borderRadius.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  streakText: {
    ...typography.caption,
    flex: 1,
  },
  rewardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  rewardDay: {
    width: '30%',
    aspectRatio: 0.9,
  },
  rewardDayInner: {
    flex: 1,
    borderRadius: borderRadius.lg,
    padding: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 30,
    backgroundColor: 'rgba(255,255,255,0.3)',
    transform: [{ skewX: '-20deg' }],
  },
  dayNumber: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: spacing.xs,
  },
  rewardIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  rewardLabel: {
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  specialBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    borderRadius: 4,
  },
  specialText: {
    color: '#FFF',
    fontSize: 8,
    fontWeight: '700',
  },
  claimButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
  },
  claimText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  hint: {
    ...typography.caption,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  dailyButton: {
    position: 'relative',
  },
  dailyGlow: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: borderRadius.full,
  },
  dailyButtonInner: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  dailyBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EF4444',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dailyBadgeText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
  },
});
