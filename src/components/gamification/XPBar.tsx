import React, { useEffect, useState, useCallback } from 'react';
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
  interpolate,
  runOnJS,
  FadeIn,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { Confetti } from '../effects';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface XPBarProps {
  compact?: boolean;
  showLevel?: boolean;
  onPress?: () => void;
}

export function XPBar({ compact = false, showLevel = true, onPress }: XPBarProps) {
  const { colors } = useTheme();
  const { xp } = useGamification();

  const progressWidth = useSharedValue(0);
  const levelScale = useSharedValue(1);
  const glowOpacity = useSharedValue(0);

  const progress = xp.xpToNextLevel > 0 ? (xp.currentLevelXP / xp.xpToNextLevel) * 100 : 0;

  useEffect(() => {
    // Animate progress bar
    progressWidth.value = withSpring(progress, {
      damping: 15,
      stiffness: 100,
    });

    // Pulse when close to level up (>80%)
    if (progress > 80) {
      glowOpacity.value = withSequence(
        withTiming(0.8, { duration: 500 }),
        withTiming(0.3, { duration: 500 }),
        withTiming(0.8, { duration: 500 }),
        withTiming(0.3, { duration: 500 })
      );
    }
  }, [progress]);

  const progressStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  const levelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: levelScale.value }],
  }));

  if (compact) {
    return (
      <Pressable onPress={onPress} style={styles.compactContainer}>
        <View style={[styles.compactBar, { backgroundColor: colors.surface }]}>
          <Animated.View
            style={[
              styles.compactProgress,
              { backgroundColor: colors.accent.primary },
              progressStyle,
            ]}
          />
        </View>
        <Text style={[styles.compactLevel, { color: colors.accent.primary }]}>
          Lv.{xp.level}
        </Text>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={onPress} style={styles.container}>
      {/* Level badge */}
      {showLevel && (
        <Animated.View style={[styles.levelBadge, levelStyle]}>
          <View style={[styles.levelCircle, { backgroundColor: colors.accent.primary }]}>
            <Text style={styles.levelNumber}>{xp.level}</Text>
          </View>
          <Text style={[styles.levelLabel, { color: colors.textSecondary }]}>LEVEL</Text>
        </Animated.View>
      )}

      {/* Progress section */}
      <View style={styles.progressSection}>
        {/* XP text */}
        <View style={styles.xpInfo}>
          <Text style={[styles.xpCurrent, { color: colors.textPrimary }]}>
            {xp.currentLevelXP.toLocaleString()}
          </Text>
          <Text style={[styles.xpSeparator, { color: colors.textTertiary }]}> / </Text>
          <Text style={[styles.xpTotal, { color: colors.textSecondary }]}>
            {xp.xpToNextLevel.toLocaleString()} XP
          </Text>
        </View>

        {/* Progress bar */}
        <View style={[styles.barContainer, { backgroundColor: colors.surface }]}>
          {/* Glow effect when close to level up */}
          <Animated.View
            style={[
              styles.glow,
              glowStyle,
              { backgroundColor: colors.accent.primary },
            ]}
          />

          {/* Progress fill */}
          <Animated.View
            style={[
              styles.progressFill,
              progressStyle,
            ]}
          >
            {/* Gradient effect */}
            <View style={styles.progressGradient}>
              <View style={[styles.progressLight, { backgroundColor: colors.accent.primary }]} />
              <View style={[styles.progressDark, { backgroundColor: colors.accent.primaryHover }]} />
            </View>

            {/* Shine effect */}
            <View style={styles.shine} />
          </Animated.View>

          {/* Milestone markers */}
          {[25, 50, 75].map((marker) => (
            <View
              key={marker}
              style={[
                styles.marker,
                { left: `${marker}%`, backgroundColor: colors.border },
              ]}
            />
          ))}
        </View>

        {/* To next level */}
        <Text style={[styles.toNext, { color: colors.textTertiary }]}>
          {(xp.xpToNextLevel - xp.currentLevelXP).toLocaleString()} XP til Level {xp.level + 1}
        </Text>
      </View>
    </Pressable>
  );
}

// Mini version for header
export function XPIndicator() {
  const { colors } = useTheme();
  const { xp } = useGamification();

  const pulseScale = useSharedValue(1);

  useEffect(() => {
    // Pulse animation every time XP changes
    pulseScale.value = withSequence(
      withSpring(1.2, { damping: 5 }),
      withSpring(1, { damping: 10 })
    );
  }, [xp.total]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  return (
    <Animated.View style={[styles.indicator, { backgroundColor: colors.surface }, animatedStyle]}>
      <Feather name="zap" size={14} color={colors.accent.primary} />
      <Text style={[styles.indicatorXP, { color: colors.accent.primary }]}>
        {xp.total.toLocaleString()}
      </Text>
    </Animated.View>
  );
}

// ============================================================================
// LEVEL UP CELEBRATION - Full-screen dramatic takeover
// Shows "Lv X → Lv Y" with confetti and haptic milestone pattern
// ============================================================================

interface LevelUpCelebrationProps {
  level: number;
  previousLevel?: number;
  onDismiss: () => void;
}

// Particle burst for level up
function LevelUpParticle({ angle, delay, color }: { angle: number; delay: number; color: string }) {
  const progress = useSharedValue(0);
  const radians = (angle * Math.PI) / 180;
  const distance = 100 + Math.random() * 60;

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(1, { duration: 1000, easing: Easing.out(Easing.cubic) })
    );
  }, []);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(progress.value, [0, 0.2, 0.7, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: Math.cos(radians) * distance * progress.value },
      { translateY: Math.sin(radians) * distance * progress.value },
      { scale: interpolate(progress.value, [0, 0.3, 1], [0.5, 1.5, 0.2]) },
    ],
  }));

  return (
    <Animated.View
      style={[
        styles.levelParticle,
        style,
        { backgroundColor: color },
      ]}
    />
  );
}

export function LevelUpCelebration({ level, previousLevel, onDismiss }: LevelUpCelebrationProps) {
  const { colors, isDark, reducedMotion } = useTheme();
  const haptics = useHaptics();

  const [showConfetti, setShowConfetti] = useState(false);
  const [canDismiss, setCanDismiss] = useState(false);

  // Animation values
  const backdropOpacity = useSharedValue(0);
  const oldLevelOpacity = useSharedValue(0);
  const oldLevelScale = useSharedValue(0.5);
  const arrowOpacity = useSharedValue(0);
  const arrowTranslateX = useSharedValue(-20);
  const newLevelScale = useSharedValue(0);
  const newLevelRotate = useSharedValue(-30);
  const glowScale = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const labelOpacity = useSharedValue(0);
  const ringScale1 = useSharedValue(0);
  const ringScale2 = useSharedValue(0);
  const ringOpacity = useSharedValue(0);

  const oldLevel = previousLevel ?? level - 1;

  useEffect(() => {
    // Trigger milestone haptic
    haptics.milestone();

    // Backdrop
    backdropOpacity.value = withTiming(1, { duration: 300 });

    // Old level appears
    oldLevelOpacity.value = withDelay(200, withTiming(1, { duration: 300 }));
    oldLevelScale.value = withDelay(
      200,
      withSequence(
        withSpring(1.1, { damping: 8 }),
        withSpring(1, { damping: 12 })
      )
    );

    // Arrow slides in
    arrowOpacity.value = withDelay(500, withTiming(1, { duration: 200 }));
    arrowTranslateX.value = withDelay(
      500,
      withSpring(0, { damping: 12, stiffness: 150 })
    );

    // New level zooms in dramatically
    newLevelScale.value = withDelay(
      700,
      withSequence(
        withSpring(1.5, { damping: 4, stiffness: 80 }),
        withSpring(1, { damping: 8 })
      )
    );
    newLevelRotate.value = withDelay(
      700,
      withSpring(0, { damping: 6, stiffness: 60 })
    );

    // Glow effect
    glowScale.value = withDelay(
      700,
      withSequence(
        withSpring(1.8, { damping: 6 }),
        withSpring(1.3, { damping: 10 })
      )
    );
    glowOpacity.value = withDelay(
      700,
      withSequence(
        withTiming(1, { duration: 200 }),
        withRepeat(
          withSequence(
            withTiming(0.5, { duration: 600 }),
            withTiming(1, { duration: 600 })
          ),
          -1,
          true
        )
      )
    );

    // Pulsing rings
    ringScale1.value = withDelay(
      800,
      withRepeat(
        withSequence(
          withTiming(2, { duration: 1500, easing: Easing.out(Easing.cubic) }),
          withTiming(0.5, { duration: 0 })
        ),
        -1
      )
    );
    ringScale2.value = withDelay(
      1200,
      withRepeat(
        withSequence(
          withTiming(2, { duration: 1500, easing: Easing.out(Easing.cubic) }),
          withTiming(0.5, { duration: 0 })
        ),
        -1
      )
    );
    ringOpacity.value = withDelay(
      800,
      withRepeat(
        withSequence(
          withTiming(0, { duration: 1500 }),
          withTiming(0.6, { duration: 0 })
        ),
        -1
      )
    );

    // Label
    labelOpacity.value = withDelay(1000, withTiming(1, { duration: 300 }));

    // Confetti burst at peak
    if (!reducedMotion) {
      setTimeout(() => setShowConfetti(true), 700);
    }

    // Allow dismiss after 2.5 seconds
    const dismissTimer = setTimeout(() => {
      setCanDismiss(true);
    }, 2500);

    return () => clearTimeout(dismissTimer);
  }, [level]);

  const handleDismiss = useCallback(() => {
    if (!canDismiss) return;

    haptics.lightTap();

    // Exit animation
    backdropOpacity.value = withTiming(0, { duration: 200 });
    newLevelScale.value = withTiming(0.5, { duration: 200 });

    setTimeout(() => {
      onDismiss();
    }, 200);
  }, [canDismiss, onDismiss, haptics]);

  // Animated styles
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const oldLevelStyle = useAnimatedStyle(() => ({
    opacity: oldLevelOpacity.value,
    transform: [{ scale: oldLevelScale.value }],
  }));

  const arrowStyle = useAnimatedStyle(() => ({
    opacity: arrowOpacity.value,
    transform: [{ translateX: arrowTranslateX.value }],
  }));

  const newLevelStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: newLevelScale.value },
      { rotate: `${newLevelRotate.value}deg` },
    ],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    transform: [{ scale: glowScale.value }],
    opacity: glowOpacity.value,
  }));

  const labelStyle = useAnimatedStyle(() => ({
    opacity: labelOpacity.value,
  }));

  const ring1Style = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale1.value }],
    opacity: ringOpacity.value,
  }));

  const ring2Style = useAnimatedStyle(() => ({
    transform: [{ scale: ringScale2.value }],
    opacity: interpolate(ringOpacity.value, [0, 0.6], [0, 0.4]),
  }));

  // Generate burst particles
  const particles = Array.from({ length: 16 }, (_, i) => ({
    angle: (i / 16) * 360,
    delay: 700 + i * 20,
  }));

  const particleColors = [
    colors.accent.primary,
    colors.accent.reward,
    '#10B981',
    '#06B6D4',
  ];

  return (
    <Modal transparent visible animationType="none">
      <Animated.View style={[styles.celebrationOverlay, backdropStyle]}>
        <BlurView
          intensity={isDark ? 60 : 40}
          style={StyleSheet.absoluteFill}
          tint={isDark ? 'dark' : 'light'}
        />

        {/* Dark overlay */}
        <View style={styles.celebrationDarkOverlay} />

        {/* Confetti */}
        {!reducedMotion && (
          <Confetti
            trigger={showConfetti}
            pieceCount={100}
            duration={4000}
            colors={['#F59E0B', '#FBBF24', '#FCD34D', colors.accent.primary]}
            onComplete={() => setShowConfetti(false)}
          />
        )}

        <Pressable style={styles.celebrationContent} onPress={handleDismiss}>
          {/* Pulsing rings */}
          {!reducedMotion && (
            <>
              <Animated.View
                style={[
                  styles.celebrationPulseRing,
                  ring1Style,
                  { borderColor: colors.accent.primary },
                ]}
              />
              <Animated.View
                style={[
                  styles.celebrationPulseRing,
                  ring2Style,
                  { borderColor: colors.accent.reward },
                ]}
              />
            </>
          )}

          {/* Glow */}
          <Animated.View
            style={[
              styles.celebrationGlow,
              glowStyle,
              { backgroundColor: colors.accent.primary },
            ]}
          />

          {/* Burst particles */}
          {!reducedMotion && (
            <View style={styles.celebrationParticles}>
              {particles.map((p, i) => (
                <LevelUpParticle
                  key={i}
                  angle={p.angle}
                  delay={p.delay}
                  color={particleColors[i % particleColors.length]}
                />
              ))}
            </View>
          )}

          {/* Level transition: Lv X → Lv Y */}
          <View style={styles.celebrationLevelRow}>
            {/* Old level */}
            <Animated.View style={[styles.celebrationOldLevel, oldLevelStyle]}>
              <Text style={styles.celebrationLevelPrefix}>Lv</Text>
              <Text style={[styles.celebrationOldNumber, { color: colors.textSecondary }]}>
                {oldLevel}
              </Text>
            </Animated.View>

            {/* Arrow */}
            <Animated.View style={arrowStyle}>
              <Feather name="arrow-right" size={32} color={colors.accent.reward} />
            </Animated.View>

            {/* New level */}
            <Animated.View style={newLevelStyle}>
              <Text style={styles.celebrationLevelPrefix}>Lv</Text>
              <Text style={[styles.celebrationNewNumber, { color: colors.accent.primary }]}>
                {level}
              </Text>
            </Animated.View>
          </View>

          {/* Label */}
          <Animated.View style={[styles.celebrationLabelContainer, labelStyle]}>
            <Text style={styles.celebrationLabel}>LEVEL UP!</Text>
          </Animated.View>

          {/* Dismiss hint */}
          {canDismiss && (
            <Animated.Text
              entering={FadeIn.duration(300)}
              style={styles.celebrationDismissHint}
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
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  compactBar: {
    width: 60,
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  compactProgress: {
    height: '100%',
    borderRadius: 3,
  },
  compactLevel: {
    fontSize: 12,
    fontWeight: '700',
  },
  levelBadge: {
    alignItems: 'center',
  },
  levelCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  levelNumber: {
    color: '#FFF',
    fontSize: 20,
    fontWeight: '800',
  },
  levelLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 1,
    marginTop: 2,
  },
  progressSection: {
    flex: 1,
  },
  xpInfo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: spacing.xs,
  },
  xpCurrent: {
    fontSize: 18,
    fontWeight: '700',
  },
  xpSeparator: {
    fontSize: 14,
  },
  xpTotal: {
    fontSize: 14,
    fontWeight: '500',
  },
  barContainer: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    position: 'relative',
  },
  glow: {
    position: 'absolute',
    top: -4,
    left: -4,
    right: -4,
    bottom: -4,
    borderRadius: 10,
    opacity: 0,
  },
  progressFill: {
    height: '100%',
    borderRadius: 6,
    overflow: 'hidden',
  },
  progressGradient: {
    flex: 1,
    flexDirection: 'row',
  },
  progressLight: {
    flex: 1,
  },
  progressDark: {
    flex: 1,
  },
  shine: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '40%',
    backgroundColor: 'rgba(255,255,255,0.3)',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  marker: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    width: 2,
    borderRadius: 1,
  },
  toNext: {
    fontSize: 11,
    marginTop: spacing.xs,
  },
  indicator: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.full,
    gap: 4,
  },
  indicatorXP: {
    fontSize: 13,
    fontWeight: '700',
  },
  // Level Up Celebration styles
  celebrationOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  celebrationDarkOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  celebrationContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
  },
  celebrationGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    opacity: 0.4,
  },
  celebrationPulseRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 3,
  },
  celebrationParticles: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  levelParticle: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  celebrationLevelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginBottom: spacing.xl,
  },
  celebrationOldLevel: {
    alignItems: 'center',
  },
  celebrationLevelPrefix: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.6)',
    marginBottom: -4,
  },
  celebrationOldNumber: {
    fontSize: 48,
    fontWeight: '900',
  },
  celebrationNewNumber: {
    fontSize: 72,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.3)',
    textShadowOffset: { width: 0, height: 4 },
    textShadowRadius: 8,
  },
  celebrationLabelContainer: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 30,
  },
  celebrationLabel: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 6,
  },
  celebrationDismissHint: {
    position: 'absolute',
    bottom: 60,
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
  },
});
