import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withSequence,
  Easing,
  FadeIn,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';

import { useTheme } from '../src/context/ThemeContext';
import { typography } from '../src/theme/typography';
import { spacing, borderRadius, animation } from '../src/theme/spacing';
import { Button } from '../src/components';
import { useHaptics } from '../src/hooks/useHaptics';
import { PulseRing, ParticleBackground } from '../src/components/effects';
import { Feather } from '@expo/vector-icons';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const BREATHE_CIRCLE_SIZE = 120;

export default function ChillBreakScreen() {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const haptics = useHaptics();
  const params = useLocalSearchParams<{
    gamesPlayed: string;
    sessionId: string;
  }>();

  const gamesPlayed = parseInt(params.gamesPlayed || '0', 10);

  // Breathing animation
  const breatheScale = useSharedValue(1);
  const breatheOpacity = useSharedValue(0.5);

  useEffect(() => {
    // Breathing animation: 4s in, 4s out
    breatheScale.value = withRepeat(
      withSequence(
        withTiming(1.3, { duration: animation.breathe, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: animation.breathe, easing: Easing.inOut(Easing.ease) })
      ),
      -1, // Infinite
      false
    );

    breatheOpacity.value = withRepeat(
      withSequence(
        withTiming(0.8, { duration: animation.breathe, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.4, { duration: animation.breathe, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );
  }, []);

  const breatheStyle = useAnimatedStyle(() => ({
    transform: [{ scale: breatheScale.value }],
    opacity: breatheOpacity.value,
  }));

  const handleContinue = () => {
    haptics.lightTap();
    router.back();
  };

  const handleEndSession = () => {
    haptics.lightTap();
    // Go back to feed and reset
    router.dismissAll();
  };

  const handleContinueWith5 = () => {
    haptics.lightTap();
    router.back();
    // TODO: Signal to start new chapter
  };

  const handleChangeCategory = () => {
    haptics.lightTap();
    router.back();
    // TODO: Show category selector
  };

  const handleViewCollection = () => {
    haptics.lightTap();
    router.push('/profile');
  };

  // Gradient colors based on theme
  const gradientColors = isDark
    ? ['#0D1321', '#1A2332', '#0D1321'] as const
    : ['#E8F4F8', '#F5F7FA', '#E8F4F8'] as const;

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={gradientColors}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />

      {/* Ambient particles for calm atmosphere */}
      <ParticleBackground intensity="calm" particleCount={15} />

      <View style={[styles.content, { paddingTop: insets.top + spacing.xxl }]}>
        {/* Header */}
        <Animated.View entering={FadeIn.delay(200)} style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Chill Break
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Du har spilt {gamesPlayed} spill. Godt jobbet!
          </Text>
        </Animated.View>

        {/* Breathing circle with pulse rings */}
        <View style={styles.breatheContainer}>
          <PulseRing
            size={BREATHE_CIRCLE_SIZE}
            color={colors.accent.primary}
            pulseCount={4}
            duration={4000}
          >
            <View
              style={[
                styles.breatheCircleInner,
                { backgroundColor: colors.surface },
              ]}
            >
              <Feather name="wind" size={32} color={colors.accent.primary} />
            </View>
          </PulseRing>
          <Text style={[styles.breatheText, { color: colors.textSecondary }]}>
            Pust
          </Text>
        </View>

        {/* Main CTAs */}
        <Animated.View entering={FadeIn.delay(400)} style={styles.mainButtons}>
          <Button
            onPress={handleContinue}
            variant="primary"
            size="large"
            fullWidth
          >
            Fortsett
          </Button>

          <Button
            onPress={handleEndSession}
            variant="secondary"
            size="large"
            fullWidth
          >
            Avslutt økt
          </Button>
        </Animated.View>

        {/* "What now?" section */}
        <Animated.View
          entering={FadeIn.delay(600)}
          style={[styles.whatNow, { borderTopColor: colors.border }]}
        >
          <Text style={[styles.whatNowTitle, { color: colors.textSecondary }]}>
            Hva nå?
          </Text>

          <View style={styles.optionsList}>
            <OptionButton
              title="Fortsett med 5 nye spill"
              onPress={handleContinueWith5}
              colors={colors}
            />
            <OptionButton
              title="Bytt kategori"
              onPress={handleChangeCategory}
              colors={colors}
            />
            <OptionButton
              title="Se samling"
              onPress={handleViewCollection}
              colors={colors}
            />
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

interface OptionButtonProps {
  title: string;
  onPress: () => void;
  colors: ReturnType<typeof import('../src/context/ThemeContext').useTheme>['colors'];
}

function OptionButton({ title, onPress, colors }: OptionButtonProps) {
  return (
    <Button
      onPress={onPress}
      variant="tertiary"
      size="medium"
      style={styles.optionButton}
    >
      {title}
    </Button>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.screenPadding,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    ...typography.h1,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
  },
  breatheContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    height: SCREEN_HEIGHT * 0.3,
    position: 'relative',
  },
  breatheCircle: {
    width: BREATHE_CIRCLE_SIZE,
    height: BREATHE_CIRCLE_SIZE,
    borderRadius: BREATHE_CIRCLE_SIZE / 2,
    position: 'absolute',
  },
  breatheCircleInner: {
    width: BREATHE_CIRCLE_SIZE * 0.6,
    height: BREATHE_CIRCLE_SIZE * 0.6,
    borderRadius: (BREATHE_CIRCLE_SIZE * 0.6) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  breatheText: {
    ...typography.caption,
    position: 'absolute',
    bottom: 20,
  },
  mainButtons: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  whatNow: {
    borderTopWidth: 1,
    paddingTop: spacing.lg,
  },
  whatNowTitle: {
    ...typography.captionMedium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  optionsList: {
    gap: spacing.sm,
  },
  optionButton: {
    alignSelf: 'center',
  },
});
