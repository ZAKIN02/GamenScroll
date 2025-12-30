import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withSequence,
  withTiming,
  withSpring,
  withDelay,
  interpolate,
  Easing,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { typography } from '../../theme/typography';
import { spacing, borderRadius } from '../../theme/spacing';

interface StreakFlameProps {
  streak: number;
  showLabel?: boolean;
  size?: 'small' | 'medium' | 'large';
  showTrail?: boolean;
}

// Trail colors based on streak milestones
const STREAK_COLORS = {
  low: { primary: '#F97316', secondary: '#FB923C', trail: 'rgba(249, 115, 22, 0.3)' },      // Orange (1-6 days)
  medium: { primary: '#EF4444', secondary: '#F87171', trail: 'rgba(239, 68, 68, 0.3)' },   // Red (7-13 days)
  high: { primary: '#DC2626', secondary: '#EF4444', trail: 'rgba(220, 38, 38, 0.4)' },     // Deep Red (14-29 days)
  legendary: { primary: '#FFD700', secondary: '#FFA500', trail: 'rgba(255, 215, 0, 0.5)' }, // Gold (30+ days)
};

function getStreakColors(streak: number) {
  if (streak >= 30) return STREAK_COLORS.legendary;
  if (streak >= 14) return STREAK_COLORS.high;
  if (streak >= 7) return STREAK_COLORS.medium;
  return STREAK_COLORS.low;
}

// Trail particle that follows the flame
function TrailParticle({
  index,
  total,
  flameSize,
  colors,
}: {
  index: number;
  total: number;
  flameSize: number;
  colors: typeof STREAK_COLORS.low;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(0);
  const scale = useSharedValue(0.5);

  const baseDelay = index * 80;
  const yOffset = index * (flameSize * 0.25);

  useEffect(() => {
    // Staggered fade in
    opacity.value = withDelay(
      baseDelay,
      withRepeat(
        withSequence(
          withTiming(0.8 - index * 0.1, { duration: 400 }),
          withTiming(0.3 - index * 0.05, { duration: 600 })
        ),
        -1,
        true
      )
    );

    // Subtle floating
    translateY.value = withDelay(
      baseDelay,
      withRepeat(
        withSequence(
          withTiming(-5, { duration: 800, easing: Easing.inOut(Easing.ease) }),
          withTiming(5, { duration: 800, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      )
    );

    // Pulse scale
    scale.value = withDelay(
      baseDelay,
      withRepeat(
        withSequence(
          withTiming(1, { duration: 500 }),
          withTiming(0.7, { duration: 500 })
        ),
        -1,
        true
      )
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [
      { translateY: translateY.value + yOffset },
      { scale: scale.value },
    ],
  }));

  const size = flameSize * (0.6 - index * 0.08);

  return (
    <Animated.View
      style={[
        styles.trailParticle,
        animStyle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.trail,
          bottom: -yOffset - flameSize * 0.2,
        },
      ]}
    />
  );
}

// Trailing glow effect
function FlameTrail({
  streak,
  flameSize,
}: {
  streak: number;
  flameSize: number;
}) {
  const colors = getStreakColors(streak);

  // Trail length based on streak
  const trailLength = streak >= 30 ? 6 : streak >= 14 ? 5 : streak >= 7 ? 4 : 3;

  const glowOpacity = useSharedValue(0);
  const glowScale = useSharedValue(1);

  useEffect(() => {
    // Pulsing glow
    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.6, { duration: 1000 }),
        withTiming(0.3, { duration: 1000 })
      ),
      -1,
      true
    );

    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.2, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  return (
    <View style={styles.trailContainer}>
      {/* Main glow behind trail */}
      <Animated.View
        style={[
          styles.trailGlow,
          glowStyle,
          {
            width: flameSize * 1.5,
            height: flameSize * (1 + trailLength * 0.3),
            backgroundColor: colors.primary,
            bottom: -flameSize * 0.5,
          },
        ]}
      />

      {/* Individual trail particles */}
      {Array.from({ length: trailLength }).map((_, i) => (
        <TrailParticle
          key={i}
          index={i}
          total={trailLength}
          flameSize={flameSize}
          colors={colors}
        />
      ))}
    </View>
  );
}

function FlameParticle({
  delay,
  baseColor,
  tipColor,
  size,
}: {
  delay: number;
  baseColor: string;
  tipColor: string;
  size: number;
}) {
  const progress = useSharedValue(0);
  const sway = useSharedValue(0);

  useEffect(() => {
    // Rise and fade
    progress.value = withRepeat(
      withSequence(
        withTiming(0, { duration: 0 }),
        withTiming(1, {
          duration: 800 + Math.random() * 400,
          easing: Easing.out(Easing.ease),
        })
      ),
      -1,
      false
    );

    // Sway side to side
    sway.value = withRepeat(
      withSequence(
        withTiming(-1, { duration: 200 + Math.random() * 100 }),
        withTiming(1, { duration: 200 + Math.random() * 100 })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(progress.value, [0, 1], [0, -size * 1.5]);
    const translateX = sway.value * (3 + Math.random() * 2);
    const scale = interpolate(progress.value, [0, 0.3, 1], [0.3, 1, 0]);
    const opacity = interpolate(progress.value, [0, 0.2, 0.8, 1], [0, 1, 0.8, 0]);

    return {
      transform: [
        { translateY },
        { translateX },
        { scale },
      ],
      opacity,
    };
  });

  return (
    <Animated.View
      style={[
        styles.flameParticle,
        {
          width: size * 0.4,
          height: size * 0.6,
          backgroundColor: baseColor,
          borderTopLeftRadius: '50%',
          borderTopRightRadius: '50%',
          borderBottomLeftRadius: '40%',
          borderBottomRightRadius: '40%',
        },
        animatedStyle,
      ]}
    />
  );
}

export function StreakFlame({ streak, showLabel = true, size = 'medium', showTrail = true }: StreakFlameProps) {
  const { colors } = useTheme();
  const pulseScale = useSharedValue(1);

  const sizeMap = {
    small: 30,
    medium: 50,
    large: 80,
  };

  const flameSize = sizeMap[size];

  // Intensity based on streak
  const intensity = Math.min(streak / 10, 1); // Max at 10-day streak
  const particleCount = Math.floor(3 + intensity * 5);

  // Colors based on streak milestone
  const streakColors = getStreakColors(streak);
  const baseColor = streakColors.primary;
  const tipColor = streak >= 30 ? streakColors.secondary : colors.accent.reward;

  useEffect(() => {
    if (streak >= 3) {
      pulseScale.value = withRepeat(
        withSequence(
          withSpring(1.1, { damping: 10 }),
          withSpring(1, { damping: 10 })
        ),
        -1,
        false
      );
    }
  }, [streak]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseScale.value }],
  }));

  if (streak === 0) {
    return (
      <View style={styles.container}>
        <Feather name="zap" size={flameSize * 0.6} color={colors.textTertiary} />
        {showLabel && (
          <Text style={[styles.label, { color: colors.textTertiary }]}>
            No streak
          </Text>
        )}
      </View>
    );
  }

  return (
    <Animated.View style={[styles.container, pulseStyle]}>
      {/* Trail effect for streaks >= 3 */}
      {showTrail && streak >= 3 && (
        <FlameTrail streak={streak} flameSize={flameSize} />
      )}

      {/* Glow effect for high streaks */}
      {streak >= 5 && (
        <View
          style={[
            styles.glow,
            {
              width: flameSize * 2,
              height: flameSize * 2,
              backgroundColor: streakColors.primary,
              shadowColor: streakColors.primary,
            },
          ]}
        />
      )}

      {/* Flame container */}
      <View style={[styles.flameContainer, { width: flameSize, height: flameSize * 1.5 }]}>
        {/* Flame particles */}
        {Array.from({ length: particleCount }).map((_, i) => (
          <FlameParticle
            key={i}
            delay={i * 100}
            baseColor={baseColor}
            tipColor={tipColor}
            size={flameSize}
          />
        ))}

        {/* Core flame */}
        <View
          style={[
            styles.flameCore,
            {
              width: flameSize * 0.5,
              height: flameSize * 0.8,
              backgroundColor: tipColor,
            },
          ]}
        />

        {/* Streak number */}
        <View style={styles.streakNumber}>
          <Text
            style={[
              styles.streakText,
              {
                color: '#FFFFFF',
                fontSize: flameSize * 0.35,
                textShadowColor: 'rgba(0,0,0,0.5)',
                textShadowOffset: { width: 0, height: 1 },
                textShadowRadius: 2,
              },
            ]}
          >
            {streak}
          </Text>
        </View>
      </View>

      {showLabel && (
        <Text style={[styles.label, { color: colors.textPrimary }]}>
          {streak} day{streak !== 1 ? 's' : ''} streak
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  flameContainer: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  flameParticle: {
    position: 'absolute',
    bottom: 0,
  },
  flameCore: {
    position: 'absolute',
    bottom: 0,
    borderTopLeftRadius: '50%',
    borderTopRightRadius: '50%',
    borderBottomLeftRadius: '30%',
    borderBottomRightRadius: '30%',
  },
  streakNumber: {
    position: 'absolute',
    bottom: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: {
    fontWeight: '800',
  },
  glow: {
    position: 'absolute',
    borderRadius: 100,
    opacity: 0.2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
  },
  label: {
    ...typography.captionMedium,
    marginTop: spacing.sm,
  },
  trailContainer: {
    position: 'absolute',
    alignItems: 'center',
    bottom: 0,
    zIndex: -1,
  },
  trailGlow: {
    position: 'absolute',
    borderRadius: 100,
    opacity: 0.3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 25,
  },
  trailParticle: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 10,
  },
});
