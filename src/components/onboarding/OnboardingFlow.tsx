import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withSequence,
  withTiming,
  withDelay,
  withRepeat,
  Easing,
  runOnJS,
  FadeIn,
  FadeOut,
  SlideInRight,
  SlideOutLeft,
} from 'react-native-reanimated';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useGamification } from '../../context/GamificationContext';
import { useHaptics } from '../../hooks/useHaptics';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';
import { Confetti } from '../effects';

// ============================================================================
// ONBOARDING FLOW
// First impressions matter - immediate reward + hook users from the start
// Based on research: Quick wins in first 30 seconds increase D1 retention by 30%
// ============================================================================

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const ONBOARDING_COMPLETE_KEY = '@onboarding_complete';
const WELCOME_XP_REWARD = 100;

interface OnboardingFlowProps {
  onComplete: () => void;
}

type OnboardingStep = 'welcome' | 'swipe_tutorial' | 'xp_intro' | 'streak_intro' | 'first_reward' | 'complete';

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();
  const { recordGamePlayed } = useGamification();

  const [step, setStep] = useState<OnboardingStep>('welcome');
  const [showConfetti, setShowConfetti] = useState(false);

  const handleNext = useCallback(() => {
    haptics.buttonPress();

    const steps: OnboardingStep[] = ['welcome', 'swipe_tutorial', 'xp_intro', 'streak_intro', 'first_reward', 'complete'];
    const currentIndex = steps.indexOf(step);

    if (currentIndex < steps.length - 1) {
      setStep(steps[currentIndex + 1]);
    }
  }, [step, haptics]);

  const handleComplete = useCallback(async () => {
    haptics.milestone();
    setShowConfetti(true);

    // Mark onboarding as complete
    await AsyncStorage.setItem(ONBOARDING_COMPLETE_KEY, 'true');

    // Give welcome XP bonus
    recordGamePlayed(WELCOME_XP_REWARD, false);

    // Wait for celebration, then finish
    setTimeout(() => {
      onComplete();
    }, 2000);
  }, [haptics, recordGamePlayed, onComplete]);

  useEffect(() => {
    if (step === 'first_reward') {
      // Auto-proceed after reward animation
      setTimeout(() => {
        handleComplete();
      }, 1500);
    }
  }, [step, handleComplete]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Confetti celebration */}
      <Confetti
        trigger={showConfetti}
        pieceCount={100}
        duration={3000}
        onComplete={() => setShowConfetti(false)}
      />

      {/* Step content */}
      {step === 'welcome' && <WelcomeStep onNext={handleNext} />}
      {step === 'swipe_tutorial' && <SwipeTutorialStep onNext={handleNext} />}
      {step === 'xp_intro' && <XPIntroStep onNext={handleNext} />}
      {step === 'streak_intro' && <StreakIntroStep onNext={handleNext} />}
      {step === 'first_reward' && <FirstRewardStep />}

      {/* Progress dots */}
      <View style={styles.progressDots}>
        {['welcome', 'swipe_tutorial', 'xp_intro', 'streak_intro', 'first_reward'].map((s, i) => {
          const steps: OnboardingStep[] = ['welcome', 'swipe_tutorial', 'xp_intro', 'streak_intro', 'first_reward'];
          const currentIndex = steps.indexOf(step);
          const isActive = i <= currentIndex;

          return (
            <View
              key={s}
              style={[
                styles.dot,
                {
                  backgroundColor: isActive ? colors.accent.primary : colors.border,
                },
              ]}
            />
          );
        })}
      </View>
    </View>
  );
}

// Check if user has completed onboarding
export async function hasCompletedOnboarding(): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(ONBOARDING_COMPLETE_KEY);
    return value === 'true';
  } catch {
    return false;
  }
}

// Reset onboarding (for testing)
export async function resetOnboarding(): Promise<void> {
  await AsyncStorage.removeItem(ONBOARDING_COMPLETE_KEY);
}

// ============================================================================
// STEP COMPONENTS
// ============================================================================

interface StepProps {
  onNext: () => void;
}

function WelcomeStep({ onNext }: StepProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  const logoScale = useSharedValue(0);
  const textOpacity = useSharedValue(0);

  useEffect(() => {
    logoScale.value = withSpring(1, { damping: 10, stiffness: 100 });
    textOpacity.value = withDelay(300, withTiming(1, { duration: 500 }));
    haptics.gameStart();
  }, []);

  const logoStyle = useAnimatedStyle(() => ({
    transform: [{ scale: logoScale.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
  }));

  return (
    <View style={styles.stepContainer}>
      <Animated.View style={[styles.logoContainer, logoStyle]}>
        <View style={[styles.logo, { backgroundColor: colors.accent.primary }]}>
          <Feather name="play" size={48} color="#FFF" />
        </View>
      </Animated.View>

      <Animated.View style={textStyle}>
        <Text style={[styles.welcomeTitle, { color: colors.textPrimary }]}>
          Velkommen til GameFeed
        </Text>
        <Text style={[styles.welcomeSubtitle, { color: colors.textSecondary }]}>
          Uendelige minispill, ett swipe av gangen
        </Text>
      </Animated.View>

      <Animated.View style={[styles.buttonContainer, textStyle]}>
        <Pressable
          onPress={onNext}
          style={[styles.button, { backgroundColor: colors.accent.primary }]}
        >
          <Text style={styles.buttonText}>La oss ga!</Text>
          <Feather name="arrow-right" size={20} color="#FFF" />
        </Pressable>
      </Animated.View>
    </View>
  );
}

function SwipeTutorialStep({ onNext }: StepProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  const phoneY = useSharedValue(0);
  const arrowY = useSharedValue(0);
  const swipeCount = useSharedValue(0);

  useEffect(() => {
    // Phone wobble animation
    phoneY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 500 }),
        withTiming(10, { duration: 500 })
      ),
      -1,
      true
    );

    // Arrow bounce
    arrowY.value = withRepeat(
      withSequence(
        withTiming(-20, { duration: 600, easing: Easing.out(Easing.ease) }),
        withTiming(0, { duration: 600, easing: Easing.in(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const phoneStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: phoneY.value }],
  }));

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: arrowY.value }],
  }));

  return (
    <View style={styles.stepContainer}>
      <Animated.View entering={FadeIn.duration(300)}>
        <Text style={[styles.stepTitle, { color: colors.textPrimary }]}>
          Swipe opp for a spille
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
          Hvert swipe gir deg et nytt spill
        </Text>
      </Animated.View>

      {/* Demo phone */}
      <View style={styles.demoContainer}>
        <Animated.View style={[styles.demoPhone, phoneStyle, { backgroundColor: colors.surface }]}>
          <View style={[styles.demoGame, { backgroundColor: colors.accent.primary + '30' }]}>
            <Feather name="play-circle" size={48} color={colors.accent.primary} />
          </View>
        </Animated.View>

        {/* Swipe indicator */}
        <Animated.View style={[styles.swipeArrow, arrowStyle]}>
          <Feather name="chevron-up" size={32} color={colors.accent.primary} />
          <Text style={[styles.swipeText, { color: colors.accent.primary }]}>Swipe</Text>
        </Animated.View>
      </View>

      <Pressable
        onPress={onNext}
        style={[styles.button, { backgroundColor: colors.accent.primary }]}
      >
        <Text style={styles.buttonText}>Skjonner!</Text>
      </Pressable>
    </View>
  );
}

function XPIntroStep({ onNext }: StepProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  const xpValue = useSharedValue(0);
  const barWidth = useSharedValue(0);
  const levelScale = useSharedValue(0);

  useEffect(() => {
    // Animate XP counting up
    xpValue.value = withTiming(250, { duration: 1500 });
    barWidth.value = withDelay(500, withSpring(60));
    levelScale.value = withDelay(1000, withSpring(1, { damping: 8 }));

    setTimeout(() => haptics.xpGain(250), 1000);
  }, []);

  const barStyle = useAnimatedStyle(() => ({
    width: `${barWidth.value}%`,
  }));

  const levelStyle = useAnimatedStyle(() => ({
    transform: [{ scale: levelScale.value }],
  }));

  return (
    <View style={styles.stepContainer}>
      <Animated.View entering={FadeIn.duration(300)}>
        <Text style={[styles.stepTitle, { color: colors.textPrimary }]}>
          Samle XP og ga opp i level
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
          Hvert spill gir deg XP og apner nye belonninger
        </Text>
      </Animated.View>

      {/* XP Demo */}
      <View style={styles.xpDemo}>
        <Animated.View style={[styles.levelBadge, levelStyle, { backgroundColor: colors.accent.primary }]}>
          <Text style={styles.levelNumber}>5</Text>
        </Animated.View>

        <View style={styles.xpBarContainer}>
          <View style={[styles.xpBarBg, { backgroundColor: colors.surface }]}>
            <Animated.View
              style={[styles.xpBarFill, barStyle, { backgroundColor: colors.accent.primary }]}
            />
          </View>
          <Text style={[styles.xpText, { color: colors.textSecondary }]}>
            250 / 500 XP
          </Text>
        </View>
      </View>

      <Pressable
        onPress={onNext}
        style={[styles.button, { backgroundColor: colors.accent.primary }]}
      >
        <Text style={styles.buttonText}>Neste</Text>
      </Pressable>
    </View>
  );
}

function StreakIntroStep({ onNext }: StepProps) {
  const { colors } = useTheme();
  const haptics = useHaptics();

  const flameScale = useSharedValue(0);
  const daysOpacity = useSharedValue(0);

  useEffect(() => {
    flameScale.value = withSpring(1, { damping: 8, stiffness: 150 });
    daysOpacity.value = withDelay(500, withTiming(1, { duration: 500 }));
    setTimeout(() => haptics.streakUp(7), 500);
  }, []);

  const flameStyle = useAnimatedStyle(() => ({
    transform: [{ scale: flameScale.value }],
  }));

  const daysStyle = useAnimatedStyle(() => ({
    opacity: daysOpacity.value,
  }));

  return (
    <View style={styles.stepContainer}>
      <Animated.View entering={FadeIn.duration(300)}>
        <Text style={[styles.stepTitle, { color: colors.textPrimary }]}>
          Bygg din streak
        </Text>
        <Text style={[styles.stepSubtitle, { color: colors.textSecondary }]}>
          Spill hver dag for a holde streaken din i live
        </Text>
      </Animated.View>

      {/* Streak demo */}
      <View style={styles.streakDemo}>
        <Animated.View style={flameStyle}>
          <View style={styles.flameBig}>
            <View style={[styles.flameBody, { backgroundColor: '#F97316' }]} />
            <View style={[styles.flameInner, { backgroundColor: '#FDE68A' }]} />
          </View>
          <Text style={[styles.streakNumber, { color: colors.textPrimary }]}>7</Text>
        </Animated.View>

        <Animated.View style={[styles.streakDays, daysStyle]}>
          {[1, 2, 3, 4, 5, 6, 7].map((day) => (
            <View
              key={day}
              style={[
                styles.streakDay,
                { backgroundColor: day <= 7 ? colors.accent.primary : colors.border },
              ]}
            >
              <Feather name="check" size={12} color="#FFF" />
            </View>
          ))}
        </Animated.View>
      </View>

      <Pressable
        onPress={onNext}
        style={[styles.button, { backgroundColor: colors.accent.primary }]}
      >
        <Text style={styles.buttonText}>Neste</Text>
      </Pressable>
    </View>
  );
}

function FirstRewardStep() {
  const { colors } = useTheme();
  const haptics = useHaptics();

  const giftScale = useSharedValue(0);
  const xpScale = useSharedValue(0);
  const glowOpacity = useSharedValue(0);

  useEffect(() => {
    // Gift entrance
    giftScale.value = withSpring(1, { damping: 8, stiffness: 100 });

    // Glow pulse
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 800 }),
        withTiming(0.3, { duration: 800 })
      ),
      -1,
      true
    );

    // XP reveal after a delay
    setTimeout(() => {
      giftScale.value = withSequence(
        withSpring(1.2, { damping: 5 }),
        withSpring(0, { damping: 10 })
      );

      setTimeout(() => {
        xpScale.value = withSpring(1, { damping: 8, stiffness: 150 });
        haptics.mysteryReveal();
      }, 300);
    }, 1000);
  }, []);

  const giftStyle = useAnimatedStyle(() => ({
    transform: [{ scale: giftScale.value }],
  }));

  const xpStyle = useAnimatedStyle(() => ({
    transform: [{ scale: xpScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
  }));

  return (
    <View style={styles.stepContainer}>
      <Text style={[styles.stepTitle, { color: colors.textPrimary }]}>
        Din velkomstgave!
      </Text>

      <View style={styles.rewardContainer}>
        {/* Glow */}
        <Animated.View
          style={[
            styles.rewardGlow,
            glowStyle,
            { backgroundColor: colors.accent.reward },
          ]}
        />

        {/* Gift */}
        <Animated.View style={[styles.giftIcon, giftStyle]}>
          <Feather name="gift" size={80} color={colors.accent.reward} />
        </Animated.View>

        {/* XP Reveal */}
        <Animated.View style={[styles.xpReveal, xpStyle]}>
          <Text style={[styles.xpAmount, { color: colors.accent.primary }]}>
            +{WELCOME_XP_REWARD}
          </Text>
          <Text style={[styles.xpLabel, { color: colors.textSecondary }]}>XP</Text>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  progressDots: {
    flexDirection: 'row',
    position: 'absolute',
    bottom: 60,
    gap: spacing.sm,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  logoContainer: {
    marginBottom: spacing.xl,
  },
  logo: {
    width: 120,
    height: 120,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
  },
  welcomeTitle: {
    ...typography.h1,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  welcomeSubtitle: {
    ...typography.body,
    textAlign: 'center',
    maxWidth: 280,
  },
  buttonContainer: {
    marginTop: spacing.xl,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.sm,
    marginTop: spacing.xl,
  },
  buttonText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
  },
  stepTitle: {
    ...typography.h2,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  stepSubtitle: {
    ...typography.body,
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: spacing.xl,
  },
  demoContainer: {
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  demoPhone: {
    width: 180,
    height: 320,
    borderRadius: 24,
    padding: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  demoGame: {
    width: '100%',
    height: '70%',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeArrow: {
    position: 'absolute',
    bottom: -60,
    alignItems: 'center',
  },
  swipeText: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: -4,
  },
  xpDemo: {
    alignItems: 'center',
    marginVertical: spacing.xl,
    width: '100%',
  },
  levelBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  levelNumber: {
    color: '#FFF',
    fontSize: 28,
    fontWeight: '800',
  },
  xpBarContainer: {
    width: '100%',
    maxWidth: 280,
  },
  xpBarBg: {
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
  },
  xpBarFill: {
    height: '100%',
    borderRadius: 6,
  },
  xpText: {
    fontSize: 13,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  streakDemo: {
    alignItems: 'center',
    marginVertical: spacing.xl,
  },
  flameBig: {
    width: 80,
    height: 100,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  flameBody: {
    width: 60,
    height: 85,
    borderRadius: 30,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  flameInner: {
    position: 'absolute',
    bottom: 10,
    width: 30,
    height: 40,
    borderRadius: 15,
  },
  streakNumber: {
    fontSize: 48,
    fontWeight: '800',
    marginTop: -20,
    textAlign: 'center',
  },
  streakDays: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginTop: spacing.lg,
  },
  streakDay: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rewardContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 200,
    width: 200,
  },
  rewardGlow: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
  },
  giftIcon: {
    position: 'absolute',
  },
  xpReveal: {
    position: 'absolute',
    alignItems: 'center',
  },
  xpAmount: {
    fontSize: 64,
    fontWeight: '900',
  },
  xpLabel: {
    fontSize: 24,
    fontWeight: '600',
    marginTop: -8,
  },
});
