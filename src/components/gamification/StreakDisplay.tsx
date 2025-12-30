import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  withRepeat,
  withDelay,
  Easing,
  interpolate,
  interpolateColor,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';

// ============================================================================
// STREAK DISPLAY - Loss aversion is a powerful motivator
// Users with 7+ day streaks are 2.3x more likely to engage daily (Duolingo data)
// ============================================================================

interface StreakDisplayProps {
  size?: 'small' | 'medium' | 'large';
  showMilestone?: boolean;
  showFreeze?: boolean;
  onPress?: () => void;
}

export function StreakDisplay({
  size = 'medium',
  showMilestone = true,
  showFreeze = true,
  onPress,
}: StreakDisplayProps) {
  const { colors } = useTheme();
  const { streak, isStreakAtRisk, getNextMilestone, useStreakFreeze } = useGamification();

  // Animation values
  const flameScale = useSharedValue(1);
  const flameRotate = useSharedValue(0);
  const glowOpacity = useSharedValue(0.5);
  const pulseScale = useSharedValue(1);
  const warningPulse = useSharedValue(1);

  const nextMilestone = getNextMilestone();
  const daysToMilestone = nextMilestone ? nextMilestone - streak.current : null;

  // Flame animation
  useEffect(() => {
    // Idle flame flicker
    flameRotate.value = withRepeat(
      withSequence(
        withTiming(-5, { duration: 200, easing: Easing.inOut(Easing.ease) }),
        withTiming(5, { duration: 200, easing: Easing.inOut(Easing.ease) }),
        withTiming(-3, { duration: 150, easing: Easing.inOut(Easing.ease) }),
        withTiming(3, { duration: 150, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 100 })
      ),
      -1,
      false
    );

    // Glow pulse
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: 1500 }),
        withTiming(0.4, { duration: 1500 })
      ),
      -1,
      true
    );

    // Pulse scale for high streaks
    if (streak.current >= 7) {
      pulseScale.value = withRepeat(
        withSequence(
          withTiming(1.05, { duration: 2000 }),
          withTiming(1, { duration: 2000 })
        ),
        -1,
        true
      );
    }
  }, [streak.current]);

  // Warning animation when streak is at risk
  useEffect(() => {
    if (isStreakAtRisk) {
      warningPulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 500 }),
          withTiming(1, { duration: 500 })
        ),
        -1,
        true
      );
    } else {
      warningPulse.value = withSpring(1);
    }
  }, [isStreakAtRisk]);

  const flameStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: flameScale.value * pulseScale.value },
      { rotate: `${flameRotate.value}deg` },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const warningStyle = useAnimatedStyle(() => ({
    transform: [{ scale: warningPulse.value }],
  }));

  // Size configurations
  const sizes = {
    small: { flame: 24, number: 18, container: 48 },
    medium: { flame: 40, number: 28, container: 80 },
    large: { flame: 64, number: 48, container: 120 },
  };

  const currentSize = sizes[size];

  // Flame color based on streak length
  const getFlameColor = () => {
    if (streak.current >= 100) return '#F59E0B'; // Gold
    if (streak.current >= 30) return '#EF4444'; // Red hot
    if (streak.current >= 7) return '#F97316'; // Orange
    return '#FB923C'; // Light orange
  };

  const getGlowColor = () => {
    if (streak.current >= 100) return 'rgba(245, 158, 11, 0.4)';
    if (streak.current >= 30) return 'rgba(239, 68, 68, 0.3)';
    return 'rgba(249, 115, 22, 0.2)';
  };

  return (
    <Pressable onPress={onPress} disabled={!onPress}>
      <View style={[styles.container, { width: currentSize.container }]}>
        {/* Glow effect */}
        <Animated.View
          style={[
            styles.glow,
            glowStyle,
            {
              backgroundColor: getGlowColor(),
              width: currentSize.container * 1.5,
              height: currentSize.container * 1.5,
              borderRadius: currentSize.container * 0.75,
            },
          ]}
        />

        {/* Flame icon */}
        <Animated.View style={[styles.flameContainer, flameStyle]}>
          <FlameIcon size={currentSize.flame} color={getFlameColor()} />
        </Animated.View>

        {/* Streak number */}
        <Text
          style={[
            styles.streakNumber,
            {
              color: colors.textPrimary,
              fontSize: currentSize.number,
            },
          ]}
        >
          {streak.current}
        </Text>

        {/* At risk warning */}
        {isStreakAtRisk && (
          <Animated.View style={[styles.warningBadge, warningStyle]}>
            <Feather name="alert-triangle" size={12} color="#FFF" />
          </Animated.View>
        )}

        {/* Milestone progress */}
        {showMilestone && daysToMilestone && daysToMilestone <= 7 && (
          <View style={styles.milestoneHint}>
            <Text style={[styles.milestoneText, { color: colors.textSecondary }]}>
              {daysToMilestone} dager til {nextMilestone}!
            </Text>
          </View>
        )}

        {/* Freeze indicator */}
        {showFreeze && streak.freezesAvailable > 0 && size !== 'small' && (
          <View style={[styles.freezeIndicator, { backgroundColor: colors.surface }]}>
            <Feather name="shield" size={12} color="#3B82F6" />
            <Text style={[styles.freezeCount, { color: '#3B82F6' }]}>
              {streak.freezesAvailable}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

// Custom flame SVG-like icon using views
function FlameIcon({ size, color }: { size: number; color: string }) {
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Main flame body */}
      <View
        style={{
          width: size * 0.6,
          height: size * 0.85,
          backgroundColor: color,
          borderRadius: size * 0.3,
          borderTopLeftRadius: size * 0.1,
          borderTopRightRadius: size * 0.1,
          transform: [{ rotate: '0deg' }],
        }}
      />
      {/* Inner flame */}
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.1,
          width: size * 0.35,
          height: size * 0.5,
          backgroundColor: '#FDE68A',
          borderRadius: size * 0.2,
          borderTopLeftRadius: size * 0.05,
          borderTopRightRadius: size * 0.05,
        }}
      />
      {/* Flame tip */}
      <View
        style={{
          position: 'absolute',
          top: -size * 0.05,
          width: size * 0.25,
          height: size * 0.35,
          backgroundColor: color,
          borderRadius: size * 0.15,
          borderBottomLeftRadius: size * 0.05,
          borderBottomRightRadius: size * 0.05,
        }}
      />
    </View>
  );
}

// Streak at risk modal/banner
interface StreakRiskBannerProps {
  onUseFreeze: () => void;
  onDismiss: () => void;
}

export function StreakRiskBanner({ onUseFreeze, onDismiss }: StreakRiskBannerProps) {
  const { colors } = useTheme();
  const { streak, isStreakAtRisk } = useGamification();

  const slideIn = useSharedValue(-100);
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (isStreakAtRisk) {
      slideIn.value = withSpring(0, { damping: 15 });
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.02, { duration: 1000 }),
          withTiming(1, { duration: 1000 })
        ),
        -1,
        true
      );
    } else {
      slideIn.value = withTiming(-100);
    }
  }, [isStreakAtRisk]);

  const bannerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: slideIn.value }, { scale: pulse.value }],
  }));

  if (!isStreakAtRisk) return null;

  return (
    <Animated.View style={[styles.riskBanner, bannerStyle, { backgroundColor: '#FEF3C7' }]}>
      <View style={styles.riskContent}>
        <View style={styles.riskIcon}>
          <Feather name="alert-triangle" size={20} color="#D97706" />
        </View>
        <View style={styles.riskText}>
          <Text style={[styles.riskTitle, { color: '#92400E' }]}>
            Din {streak.current}-dagers streak er i fare!
          </Text>
          <Text style={[styles.riskSubtitle, { color: '#B45309' }]}>
            Spill na for a beholde den
          </Text>
        </View>
      </View>

      {streak.freezesAvailable > 0 && (
        <Pressable
          onPress={onUseFreeze}
          style={[styles.freezeButton, { backgroundColor: '#3B82F6' }]}
        >
          <Feather name="shield" size={14} color="#FFF" />
          <Text style={styles.freezeButtonText}>Bruk Freeze</Text>
        </Pressable>
      )}

      <Pressable onPress={onDismiss} style={styles.dismissButton}>
        <Feather name="x" size={18} color="#92400E" />
      </Pressable>
    </Animated.View>
  );
}

// Compact streak for header
export function StreakBadge() {
  const { colors } = useTheme();
  const { streak, isStreakAtRisk } = useGamification();

  const pulse = useSharedValue(1);

  useEffect(() => {
    if (isStreakAtRisk) {
      pulse.value = withRepeat(
        withSequence(
          withTiming(1.1, { duration: 600 }),
          withTiming(1, { duration: 600 })
        ),
        -1,
        true
      );
    }
  }, [isStreakAtRisk]);

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  return (
    <Animated.View
      style={[
        styles.badge,
        badgeStyle,
        {
          backgroundColor: isStreakAtRisk ? '#FEF3C7' : colors.surface,
          borderColor: isStreakAtRisk ? '#F59E0B' : colors.border,
        },
      ]}
    >
      <FlameIcon size={16} color={isStreakAtRisk ? '#F59E0B' : '#F97316'} />
      <Text
        style={[
          styles.badgeNumber,
          { color: isStreakAtRisk ? '#D97706' : colors.textPrimary },
        ]}
      >
        {streak.current}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
  },
  flameContainer: {
    marginBottom: spacing.xs,
  },
  streakNumber: {
    fontWeight: '800',
    textAlign: 'center',
  },
  warningBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#F59E0B',
    borderRadius: 10,
    width: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  milestoneHint: {
    marginTop: spacing.xs,
  },
  milestoneText: {
    fontSize: 10,
    textAlign: 'center',
  },
  freezeIndicator: {
    position: 'absolute',
    bottom: -8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.full,
    gap: 2,
  },
  freezeCount: {
    fontSize: 10,
    fontWeight: '600',
  },
  riskBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderRadius: borderRadius.lg,
    marginHorizontal: spacing.md,
    marginVertical: spacing.sm,
  },
  riskContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  riskIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
  },
  riskText: {
    flex: 1,
  },
  riskTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  riskSubtitle: {
    fontSize: 12,
  },
  freezeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.md,
    gap: 4,
  },
  freezeButtonText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '600',
  },
  dismissButton: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    borderWidth: 1,
    gap: 4,
  },
  badgeNumber: {
    fontSize: 14,
    fontWeight: '700',
  },
});
