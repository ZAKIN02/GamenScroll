import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Modal, Dimensions, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withDelay,
  withTiming,
  withRepeat,
  Easing,
  interpolate,
  runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { Confetti } from '../effects';

// ============================================================================
// ACHIEVEMENT CEREMONY - Full-screen dramatic celebration
// Creates anticipation and satisfaction when achievements unlock
// ============================================================================

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Rarity configurations
const RARITY_CONFIG = {
  common: {
    color: '#9CA3AF',
    glow: 'rgba(156, 163, 175, 0.4)',
    confettiCount: 30,
    confettiColors: ['#9CA3AF', '#D1D5DB', '#E5E7EB'],
    label: 'COMMON',
    haptic: 'light' as const,
  },
  rare: {
    color: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.5)',
    confettiCount: 50,
    confettiColors: ['#3B82F6', '#60A5FA', '#93C5FD'],
    label: 'RARE',
    haptic: 'medium' as const,
  },
  epic: {
    color: '#8B5CF6',
    glow: 'rgba(139, 92, 246, 0.6)',
    confettiCount: 80,
    confettiColors: ['#8B5CF6', '#A78BFA', '#C4B5FD', '#E879F9'],
    label: 'EPIC',
    haptic: 'heavy' as const,
  },
  legendary: {
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.7)',
    confettiCount: 120,
    confettiColors: ['#F59E0B', '#FBBF24', '#FCD34D', '#FDE68A'],
    label: 'LEGENDARY',
    haptic: 'milestone' as const,
  },
};

type Rarity = keyof typeof RARITY_CONFIG;

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon?: string;
  rarity: Rarity;
  xpReward: number;
}

interface AchievementCeremonyProps {
  achievement: Achievement | null;
  onComplete: () => void;
}

// Star burst particle
function StarParticle({ angle, delay, color }: { angle: number; delay: number; color: string }) {
  const progress = useSharedValue(0);
  const radians = (angle * Math.PI) / 180;
  const distance = 80 + Math.random() * 40;

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.2, 0.8, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: Math.cos(radians) * distance * progress.value },
      { translateY: Math.sin(radians) * distance * progress.value },
      { scale: interpolate(progress.value, [0, 0.3, 1], [0.5, 1.2, 0.3]) },
      { rotate: `${progress.value * 360}deg` },
    ],
  }));

  return (
    <Animated.View style={[styles.starParticle, style]}>
      <Feather name="star" size={16} color={color} />
    </Animated.View>
  );
}

// Ring pulse effect
function PulseRing({ delay, color }: { delay: number; color: string }) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(0);

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withTiming(2.5, { duration: 1000, easing: Easing.out(Easing.cubic) })
    );
    opacity.value = withDelay(
      delay,
      withSequence(
        withTiming(0.8, { duration: 200 }),
        withTiming(0, { duration: 800 })
      )
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
    borderColor: color,
  }));

  return <Animated.View style={[styles.pulseRing, style]} />;
}

// XP counter that animates up
function XPCounter({ value, color }: { value: number; color: string }) {
  const countUp = useSharedValue(0);
  const scale = useSharedValue(0.8);

  useEffect(() => {
    countUp.value = withDelay(
      1200,
      withTiming(value, { duration: 800, easing: Easing.out(Easing.cubic) })
    );
    scale.value = withDelay(
      1200,
      withSequence(
        withSpring(1.2, { damping: 6, stiffness: 200 }),
        withSpring(1, { damping: 10 })
      )
    );
  }, [value]);

  const style = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: interpolate(scale.value, [0.8, 1], [0, 1]),
  }));

  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const currentValue = Math.round(countUp.value);
      setDisplayValue(currentValue);
      if (currentValue >= value) {
        clearInterval(interval);
      }
    }, 16);
    return () => clearInterval(interval);
  }, [value]);

  return (
    <Animated.View style={[styles.xpContainer, style]}>
      <Text style={[styles.xpValue, { color }]}>+{displayValue}</Text>
      <Text style={[styles.xpLabel, { color }]}>XP</Text>
    </Animated.View>
  );
}

export function AchievementCeremony({ achievement, onComplete }: AchievementCeremonyProps) {
  const { colors, isDark, reducedMotion } = useTheme();
  const haptics = useHaptics();

  const [showConfetti, setShowConfetti] = useState(false);
  const [canDismiss, setCanDismiss] = useState(false);

  // Animation values
  const backdropOpacity = useSharedValue(0);
  const iconScale = useSharedValue(0);
  const iconRotate = useSharedValue(-180);
  const titleOpacity = useSharedValue(0);
  const titleTranslateY = useSharedValue(30);
  const descOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const rarityLabelScale = useSharedValue(0);

  const config = achievement ? RARITY_CONFIG[achievement.rarity] : RARITY_CONFIG.common;

  useEffect(() => {
    if (!achievement) return;

    // Reset all animations
    backdropOpacity.value = 0;
    iconScale.value = 0;
    iconRotate.value = -180;
    titleOpacity.value = 0;
    titleTranslateY.value = 30;
    descOpacity.value = 0;
    glowScale.value = 0;
    glowOpacity.value = 0;
    rarityLabelScale.value = 0;
    setCanDismiss(false);

    // Trigger haptic based on rarity
    switch (config.haptic) {
      case 'light':
        haptics.lightTap();
        break;
      case 'medium':
        haptics.mediumTap();
        break;
      case 'heavy':
        haptics.heavyTap();
        break;
      case 'milestone':
        haptics.milestone();
        break;
    }

    // Backdrop fade in
    backdropOpacity.value = withTiming(1, { duration: 300 });

    // Icon entrance with dramatic spin
    iconScale.value = withDelay(
      200,
      withSpring(1, { damping: 6, stiffness: 100 })
    );
    iconRotate.value = withDelay(
      200,
      withSpring(0, { damping: 8, stiffness: 80 })
    );

    // Glow effect
    glowScale.value = withDelay(
      300,
      withSequence(
        withSpring(1.5, { damping: 8, stiffness: 100 }),
        withSpring(1.2, { damping: 10 })
      )
    );
    glowOpacity.value = withDelay(
      300,
      withSequence(
        withTiming(1, { duration: 300 }),
        withRepeat(
          withSequence(
            withTiming(0.6, { duration: 800 }),
            withTiming(1, { duration: 800 })
          ),
          -1,
          true
        )
      )
    );

    // Rarity label pop
    rarityLabelScale.value = withDelay(
      500,
      withSequence(
        withSpring(1.3, { damping: 5, stiffness: 200 }),
        withSpring(1, { damping: 8 })
      )
    );

    // Title slide up
    titleOpacity.value = withDelay(700, withTiming(1, { duration: 300 }));
    titleTranslateY.value = withDelay(
      700,
      withSpring(0, { damping: 15, stiffness: 150 })
    );

    // Description fade in
    descOpacity.value = withDelay(900, withTiming(1, { duration: 300 }));

    // Confetti for epic+ rarity
    if (achievement.rarity === 'epic' || achievement.rarity === 'legendary') {
      setTimeout(() => setShowConfetti(true), 400);
    }

    // Allow dismiss after 2 seconds
    const dismissTimer = setTimeout(() => {
      setCanDismiss(true);
    }, 2000);

    return () => clearTimeout(dismissTimer);
  }, [achievement]);

  const handleDismiss = useCallback(() => {
    if (!canDismiss) return;

    haptics.lightTap();

    // Exit animation
    backdropOpacity.value = withTiming(0, { duration: 200 });
    iconScale.value = withTiming(0.5, { duration: 200 });

    setTimeout(() => {
      onComplete();
    }, 200);
  }, [canDismiss, onComplete, haptics]);

  // Animated styles
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { rotate: `${iconRotate.value}deg` },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
    opacity: glowOpacity.value,
  }));

  const rarityLabelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: rarityLabelScale.value }],
    opacity: rarityLabelScale.value,
  }));

  const titleStyle = useAnimatedStyle(() => ({
    opacity: titleOpacity.value,
    transform: [{ translateY: titleTranslateY.value }],
  }));

  const descStyle = useAnimatedStyle(() => ({
    opacity: descOpacity.value,
  }));

  if (!achievement) return null;

  // Generate star particles
  const starParticles = Array.from({ length: 12 }, (_, i) => ({
    angle: (i / 12) * 360,
    delay: 400 + i * 30,
  }));

  return (
    <Modal transparent visible={!!achievement} animationType="none">
      <Animated.View style={[styles.backdrop, backdropStyle]}>
        <BlurView
          intensity={isDark ? 60 : 40}
          style={StyleSheet.absoluteFill}
          tint={isDark ? 'dark' : 'light'}
        />

        {/* Dark overlay for drama */}
        <View style={[styles.darkOverlay, { opacity: isDark ? 0.7 : 0.5 }]} />

        {/* Confetti */}
        {!reducedMotion && (
          <Confetti
            trigger={showConfetti}
            pieceCount={config.confettiCount}
            duration={4000}
            colors={config.confettiColors}
            onComplete={() => setShowConfetti(false)}
          />
        )}

        <Pressable
          style={styles.content}
          onPress={handleDismiss}
        >
          {/* Pulse rings */}
          {!reducedMotion && (
            <>
              <PulseRing delay={300} color={config.color} />
              <PulseRing delay={500} color={config.color} />
              <PulseRing delay={700} color={config.color} />
            </>
          )}

          {/* Glow effect */}
          <Animated.View style={[styles.glow, glowStyle, { backgroundColor: config.glow }]} />

          {/* Star particles */}
          {!reducedMotion && (
            <View style={styles.starContainer}>
              {starParticles.map((particle, i) => (
                <StarParticle
                  key={i}
                  angle={particle.angle}
                  delay={particle.delay}
                  color={config.color}
                />
              ))}
            </View>
          )}

          {/* Icon */}
          <Animated.View style={[styles.iconWrapper, iconStyle]}>
            <View style={[styles.iconCircle, { backgroundColor: config.color }]}>
              <Feather
                name={(achievement.icon as keyof typeof Feather.glyphMap) || 'award'}
                size={64}
                color="#FFF"
              />
            </View>
          </Animated.View>

          {/* Rarity label */}
          <Animated.View style={[styles.rarityLabelContainer, rarityLabelStyle]}>
            <View style={[styles.rarityLabel, { backgroundColor: config.color }]}>
              <Text style={styles.rarityLabelText}>{config.label}</Text>
            </View>
          </Animated.View>

          {/* Achievement Title */}
          <Animated.Text style={[styles.title, titleStyle]}>
            {achievement.title}
          </Animated.Text>

          {/* Description */}
          <Animated.Text style={[styles.description, descStyle, { color: colors.textSecondary }]}>
            {achievement.description}
          </Animated.Text>

          {/* XP Reward */}
          <XPCounter value={achievement.xpReward} color={config.color} />

          {/* Dismiss hint */}
          {canDismiss && (
            <Animated.Text
              entering={require('react-native-reanimated').FadeIn.duration(300)}
              style={styles.dismissHint}
            >
              Trykk for å fortsette
            </Animated.Text>
          )}
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  darkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  glow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  starContainer: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  starParticle: {
    position: 'absolute',
  },
  pulseRing: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
  },
  iconWrapper: {
    marginBottom: spacing.lg,
  },
  iconCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 12,
  },
  rarityLabelContainer: {
    marginBottom: spacing.md,
  },
  rarityLabel: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  rarityLabelText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFF',
    textAlign: 'center',
    marginBottom: spacing.sm,
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  description: {
    fontSize: 16,
    textAlign: 'center',
    marginBottom: spacing.xl,
    maxWidth: 280,
    lineHeight: 22,
  },
  xpContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  xpValue: {
    fontSize: 48,
    fontWeight: '900',
  },
  xpLabel: {
    fontSize: 20,
    fontWeight: '700',
  },
  dismissHint: {
    position: 'absolute',
    bottom: 60,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
  },
});
