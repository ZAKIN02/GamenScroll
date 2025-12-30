import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withDelay,
  withTiming,
  runOnJS,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import type { PendingReward } from '../../context/GamificationContext';
import { Confetti } from '../effects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Rarity colors for achievements
const RARITY_COLORS = {
  common: '#9CA3AF',
  rare: '#3B82F6',
  epic: '#8B5CF6',
  legendary: '#F59E0B',
};

const RARITY_GLOW = {
  common: 'rgba(156, 163, 175, 0.3)',
  rare: 'rgba(59, 130, 246, 0.4)',
  epic: 'rgba(139, 92, 246, 0.5)',
  legendary: 'rgba(245, 158, 11, 0.6)',
};

interface RewardPopupProps {
  reward: PendingReward | null;
  onDismiss: () => void;
}

export function RewardPopup({ reward, onDismiss }: RewardPopupProps) {
  const { colors, isDark } = useTheme();
  const haptics = useHaptics();
  const [showConfetti, setShowConfetti] = useState(false);

  // Animation values
  const scale = useSharedValue(0);
  const rotate = useSharedValue(-10);
  const opacity = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const particleProgress = useSharedValue(0);
  const valueCountUp = useSharedValue(0);

  useEffect(() => {
    if (reward) {
      // Reset animations
      scale.value = 0;
      rotate.value = -10;
      opacity.value = 0;
      glowOpacity.value = 0;
      particleProgress.value = 0;
      valueCountUp.value = 0;

      // Haptic feedback based on reward type
      if (reward.type === 'level_up' || reward.type === 'achievement') {
        haptics.milestone();
        setShowConfetti(true);
      } else if (reward.type === 'combo') {
        haptics.mediumImpact();
      } else {
        haptics.lightTap();
      }

      // Entrance animation
      opacity.value = withTiming(1, { duration: 200 });
      scale.value = withSequence(
        withSpring(1.1, { damping: 8, stiffness: 200 }),
        withSpring(1, { damping: 12 })
      );
      rotate.value = withSequence(
        withTiming(5, { duration: 100 }),
        withSpring(0, { damping: 10 })
      );

      // Glow pulse for special rewards
      if (reward.rarity === 'epic' || reward.rarity === 'legendary' || reward.type === 'level_up') {
        glowOpacity.value = withSequence(
          withTiming(1, { duration: 300 }),
          withTiming(0.5, { duration: 500 }),
          withTiming(1, { duration: 500 }),
          withTiming(0.5, { duration: 500 })
        );
      }

      // Particle burst
      particleProgress.value = withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) });

      // Count up animation for values
      if (reward.value && reward.value > 0) {
        valueCountUp.value = withTiming(reward.value, {
          duration: 1000,
          easing: Easing.out(Easing.cubic),
        });
      }
    }
  }, [reward]);

  const containerStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { scale: scale.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: 1 + glowOpacity.value * 0.1 }],
  }));

  if (!reward) return null;

  const rarityColor = reward.rarity ? RARITY_COLORS[reward.rarity as keyof typeof RARITY_COLORS] : colors.accent.primary;
  const glowColor = reward.rarity ? RARITY_GLOW[reward.rarity as keyof typeof RARITY_GLOW] : 'rgba(20, 184, 166, 0.3)';

  const getIcon = () => {
    if (reward.icon) return reward.icon as keyof typeof Feather.glyphMap;
    switch (reward.type) {
      case 'xp': return 'zap';
      case 'level_up': return 'arrow-up-circle';
      case 'achievement': return 'award';
      case 'streak_milestone': return 'flame' as any;
      case 'daily': return 'gift';
      case 'combo': return 'trending-up';
      default: return 'star';
    }
  };

  const getBackgroundColor = () => {
    if (reward.type === 'level_up') return colors.accent.primary;
    if (reward.type === 'combo') return '#F97316';
    if (reward.rarity === 'legendary') return '#F59E0B';
    if (reward.rarity === 'epic') return '#8B5CF6';
    return colors.surface;
  };

  return (
    <Modal transparent visible={!!reward} animationType="none">
      <Pressable style={styles.backdrop} onPress={onDismiss}>
        <BlurView intensity={isDark ? 40 : 20} style={StyleSheet.absoluteFill} tint={isDark ? 'dark' : 'light'} />

        {/* Confetti for big rewards */}
        <Confetti
          trigger={showConfetti}
          pieceCount={reward.type === 'level_up' ? 100 : 60}
          duration={3000}
          onComplete={() => setShowConfetti(false)}
        />

        <Animated.View style={[styles.container, containerStyle]}>
          {/* Glow effect */}
          <Animated.View
            style={[
              styles.glow,
              glowStyle,
              { backgroundColor: glowColor },
            ]}
          />

          {/* Main card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: getBackgroundColor(),
                borderColor: rarityColor,
                borderWidth: reward.rarity === 'legendary' || reward.rarity === 'epic' ? 2 : 1,
              },
            ]}
          >
            {/* Icon */}
            <View style={[styles.iconContainer, { backgroundColor: `${rarityColor}20` }]}>
              <Feather
                name={getIcon()}
                size={48}
                color={reward.type === 'level_up' || reward.type === 'combo' ? '#FFF' : rarityColor}
              />
            </View>

            {/* Title */}
            <Text
              style={[
                styles.title,
                {
                  color: reward.type === 'level_up' || reward.type === 'combo' ? '#FFF' : colors.textPrimary,
                },
              ]}
            >
              {reward.title}
            </Text>

            {/* Subtitle */}
            {reward.subtitle && (
              <Text
                style={[
                  styles.subtitle,
                  {
                    color: reward.type === 'level_up' || reward.type === 'combo'
                      ? 'rgba(255,255,255,0.8)'
                      : colors.textSecondary,
                  },
                ]}
              >
                {reward.subtitle}
              </Text>
            )}

            {/* Value display */}
            {reward.value && reward.type !== 'level_up' && (
              <AnimatedValue
                value={reward.value}
                color={reward.type === 'combo' ? '#FFF' : colors.accent.reward}
                label={reward.type === 'xp' ? 'XP' : reward.type === 'combo' ? 'x' : ''}
              />
            )}

            {/* Rarity badge */}
            {reward.rarity && (
              <View style={[styles.rarityBadge, { backgroundColor: rarityColor }]}>
                <Text style={styles.rarityText}>
                  {reward.rarity.toUpperCase()}
                </Text>
              </View>
            )}

            {/* Tap to continue */}
            <Text
              style={[
                styles.tapHint,
                {
                  color: reward.type === 'level_up' || reward.type === 'combo'
                    ? 'rgba(255,255,255,0.6)'
                    : colors.textTertiary,
                },
              ]}
            >
              Trykk for a fortsette
            </Text>
          </View>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}

interface AnimatedValueProps {
  value: number;
  color: string;
  label: string;
}

function AnimatedValue({ value, color, label }: AnimatedValueProps) {
  const animatedValue = useSharedValue(0);
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    animatedValue.value = withTiming(value, {
      duration: 1000,
      easing: Easing.out(Easing.cubic),
    });

    // Update display value
    const interval = setInterval(() => {
      const current = Math.floor(animatedValue.value);
      setDisplayValue(current);
      if (current >= value) {
        clearInterval(interval);
        setDisplayValue(value);
      }
    }, 16);

    return () => clearInterval(interval);
  }, [value]);

  return (
    <View style={styles.valueContainer}>
      <Text style={[styles.valueText, { color }]}>
        {label === 'x' ? '' : '+'}{displayValue.toLocaleString()}{label}
      </Text>
    </View>
  );
}

// Floating XP popup for quick rewards (shows during gameplay)
interface FloatingXPProps {
  amount: number;
  x: number;
  y: number;
  onComplete: () => void;
}

export function FloatingXP({ amount, x, y, onComplete }: FloatingXPProps) {
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const scale = useSharedValue(0.5);

  useEffect(() => {
    scale.value = withSpring(1, { damping: 10, stiffness: 200 });
    translateY.value = withTiming(-100, { duration: 1500, easing: Easing.out(Easing.cubic) });
    opacity.value = withDelay(
      800,
      withTiming(0, { duration: 700 }, (finished) => {
        if (finished) {
          runOnJS(onComplete)();
        }
      })
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.floatingXP, { left: x, top: y }, animatedStyle]}>
      <Text style={styles.floatingXPText}>+{amount} XP</Text>
    </Animated.View>
  );
}

// ============================================================================
// COMBO METER - Visual Crescendo System
// Escalating colors, pulsing glow, warning flash for maximum juice
// ============================================================================

interface ComboMeterProps {
  combo: number;
  multiplier: number;
  expiresAt: number | null;
}

// Combo tier colors - escalating intensity
const COMBO_COLORS = {
  low: '#14B8A6',      // Teal (1-4)
  medium: '#F97316',   // Orange (5-9)
  high: '#F59E0B',     // Gold (10-14)
  legendary: '#EF4444', // Red (15+)
};

const getComboTier = (combo: number) => {
  if (combo >= 15) return 'legendary';
  if (combo >= 10) return 'high';
  if (combo >= 5) return 'medium';
  return 'low';
};

export function ComboMeter({ combo, multiplier, expiresAt }: ComboMeterProps) {
  const { colors, reducedMotion } = useTheme();

  // Animation values
  const scale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);
  const pulseScale = useSharedValue(1);
  const warningFlash = useSharedValue(0);
  const shakeX = useSharedValue(0);

  const [timeLeft, setTimeLeft] = useState(100);
  const prevCombo = React.useRef(combo);

  // Combo increase animation
  useEffect(() => {
    if (combo > prevCombo.current && combo > 0) {
      // Scale pop
      scale.value = withSequence(
        withSpring(1.4, { damping: 5, stiffness: 400 }),
        withSpring(1, { damping: 8, stiffness: 200 })
      );

      // Glow burst at milestones (5, 10, 15, 20)
      if (combo === 5 || combo === 10 || combo === 15 || combo === 20) {
        glowOpacity.value = withSequence(
          withTiming(1, { duration: 100 }),
          withTiming(0.6, { duration: 200 }),
          withTiming(1, { duration: 200 }),
          withTiming(0.4, { duration: 300 })
        );
      }
    }
    prevCombo.current = combo;
  }, [combo]);

  // Continuous pulse for high combos
  useEffect(() => {
    if (reducedMotion || combo < 10) {
      pulseScale.value = 1;
      return;
    }

    // Faster pulse for higher combos
    const pulseDuration = combo >= 15 ? 400 : 600;

    const animatePulse = () => {
      pulseScale.value = withSequence(
        withTiming(1.05, { duration: pulseDuration / 2, easing: Easing.inOut(Easing.sin) }),
        withTiming(1, { duration: pulseDuration / 2, easing: Easing.inOut(Easing.sin) })
      );
    };

    animatePulse();
    const interval = setInterval(animatePulse, pulseDuration);

    return () => clearInterval(interval);
  }, [combo, reducedMotion]);

  // Timer and warning
  useEffect(() => {
    if (!expiresAt) {
      setTimeLeft(100);
      warningFlash.value = 0;
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, ((expiresAt - now) / 5000) * 100);
      setTimeLeft(remaining);

      // Warning flash when < 20% time left
      if (remaining > 0 && remaining <= 20 && warningFlash.value === 0) {
        warningFlash.value = withSequence(
          withTiming(1, { duration: 100 }),
          withTiming(0, { duration: 100 }),
          withTiming(1, { duration: 100 }),
          withTiming(0, { duration: 100 }),
          withTiming(1, { duration: 100 }),
          withTiming(0, { duration: 200 })
        );

        // Shake for urgency
        if (!reducedMotion) {
          shakeX.value = withSequence(
            withTiming(-3, { duration: 50 }),
            withTiming(3, { duration: 50 }),
            withTiming(-2, { duration: 50 }),
            withTiming(2, { duration: 50 }),
            withTiming(0, { duration: 50 })
          );
        }
      }

      if (remaining <= 0) {
        clearInterval(interval);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [expiresAt, reducedMotion]);

  // Animation styles
  const containerStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value * pulseScale.value },
      { translateX: shakeX.value },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const warningStyle = useAnimatedStyle(() => ({
    opacity: warningFlash.value,
  }));

  if (combo === 0) return null;

  const tier = getComboTier(combo);
  const comboColor = COMBO_COLORS[tier];
  const isLegendary = tier === 'legendary';
  const isHigh = tier === 'high' || tier === 'legendary';

  return (
    <Animated.View style={[styles.comboMeter, containerStyle]}>
      {/* Glow effect for high combos */}
      {isHigh && (
        <Animated.View
          style={[
            styles.comboGlow,
            glowStyle,
            { backgroundColor: comboColor, shadowColor: comboColor },
          ]}
        />
      )}

      {/* Warning flash overlay */}
      <Animated.View
        style={[
          styles.comboWarningFlash,
          warningStyle,
          { backgroundColor: '#EF4444' },
        ]}
      />

      <View style={[
        styles.comboBackground,
        {
          backgroundColor: `${colors.surface}F0`,
          borderColor: comboColor,
          borderWidth: isHigh ? 2 : 1,
        }
      ]}>
        {/* Progress bar */}
        <View
          style={[
            styles.comboProgress,
            {
              backgroundColor: comboColor,
              width: `${timeLeft}%`,
              opacity: timeLeft <= 20 ? 0.6 : 0.35,
            },
          ]}
        />

        {/* Content */}
        <View style={styles.comboContent}>
          {/* Combo count with tier styling */}
          <View style={styles.comboCountRow}>
            {isLegendary && <Text style={styles.comboFire}>🔥</Text>}
            <Text style={[
              styles.comboCount,
              {
                color: comboColor,
                fontSize: isHigh ? 34 : 28,
                textShadowColor: isHigh ? comboColor : 'transparent',
                textShadowRadius: isHigh ? 8 : 0,
              }
            ]}>
              {combo}x
            </Text>
            {isLegendary && <Text style={styles.comboFire}>🔥</Text>}
          </View>

          <Text style={[styles.comboLabel, { color: colors.textSecondary }]}>
            {isLegendary ? 'LEGENDARY' : isHigh ? 'ON FIRE' : 'COMBO'}
          </Text>

          <Text style={[
            styles.comboMultiplier,
            {
              color: isHigh ? comboColor : colors.accent.reward,
              fontWeight: isHigh ? '800' : '600',
            }
          ]}>
            {multiplier.toFixed(1)}x XP
          </Text>
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    alignItems: 'center',
  },
  glow: {
    position: 'absolute',
    width: 300,
    height: 300,
    borderRadius: 150,
    opacity: 0.5,
  },
  card: {
    width: SCREEN_WIDTH * 0.85,
    maxWidth: 340,
    borderRadius: borderRadius.xxl,
    padding: spacing.xl,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  iconContainer: {
    width: 96,
    height: 96,
    borderRadius: 48,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h1,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  valueContainer: {
    marginVertical: spacing.md,
  },
  valueText: {
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
  },
  rarityBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    marginTop: spacing.sm,
  },
  rarityText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  tapHint: {
    ...typography.caption,
    marginTop: spacing.lg,
  },
  floatingXP: {
    position: 'absolute',
    zIndex: 1000,
  },
  floatingXPText: {
    color: '#14B8A6',
    fontSize: 24,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  comboMeter: {
    position: 'absolute',
    top: 120,
    left: spacing.lg,
    zIndex: 100,
  },
  comboGlow: {
    position: 'absolute',
    top: -20,
    left: -20,
    right: -20,
    bottom: -20,
    borderRadius: borderRadius.xxl,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 20,
  },
  comboWarningFlash: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: borderRadius.lg,
    opacity: 0.3,
  },
  comboBackground: {
    borderRadius: borderRadius.lg,
    overflow: 'hidden',
    minWidth: 110,
  },
  comboProgress: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
  },
  comboContent: {
    padding: spacing.sm,
    alignItems: 'center',
  },
  comboCountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  comboCount: {
    fontWeight: '800',
  },
  comboFire: {
    fontSize: 16,
  },
  comboLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
  },
  comboMultiplier: {
    fontSize: 12,
    marginTop: 2,
  },
});
