import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { spacing, animation } from '../theme/spacing';

interface ScoreDisplayProps {
  score: number;
  isNewBest?: boolean;
  previousBest?: number;
  animate?: boolean;
  onAnimationComplete?: () => void;
}

export function ScoreDisplay({
  score,
  isNewBest = false,
  previousBest,
  animate = true,
  onAnimationComplete,
}: ScoreDisplayProps) {
  const { colors } = useTheme();
  const displayedScore = useSharedValue(animate ? 0 : score);
  const scale = useSharedValue(animate ? 0.8 : 1);
  const badgeOpacity = useSharedValue(0);

  const triggerHaptic = () => {
    if (isNewBest) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  useEffect(() => {
    if (animate) {
      // Count up animation
      displayedScore.value = withTiming(score, {
        duration: animation.scoreCountUp,
        easing: Easing.out(Easing.cubic),
      });

      // Scale in
      scale.value = withSpring(1, {
        damping: 12,
        stiffness: 100,
      });

      // Show badge after count up
      if (isNewBest) {
        setTimeout(() => {
          badgeOpacity.value = withSpring(1);
          runOnJS(triggerHaptic)();
        }, animation.scoreCountUp);
      }

      // Callback
      if (onAnimationComplete) {
        setTimeout(onAnimationComplete, animation.scoreCountUp + 200);
      }
    }
  }, [score, animate, isNewBest]);

  const scoreAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    opacity: badgeOpacity.value,
    transform: [{ scale: badgeOpacity.value }],
  }));

  // For animated score, we'll display the rounded value
  const AnimatedText = Animated.createAnimatedComponent(Text);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.scoreContainer, scoreAnimatedStyle]}>
        <Text style={[styles.score, { color: colors.textPrimary }]}>
          {Math.round(displayedScore.value)}
        </Text>
      </Animated.View>

      {isNewBest && (
        <Animated.View
          style={[
            styles.badge,
            { backgroundColor: colors.accent.reward },
            badgeAnimatedStyle,
          ]}
        >
          <Feather name="star" size={14} color="#FFFFFF" />
          <Text style={styles.badgeText}>New Best!</Text>
        </Animated.View>
      )}

      {previousBest !== undefined && !isNewBest && (
        <View style={styles.previousBest}>
          <Text style={[styles.previousLabel, { color: colors.textSecondary }]}>
            Best: {previousBest}
          </Text>
        </View>
      )}
    </View>
  );
}

// Simpler version for in-game display
export function InGameScore({ score }: { score: number }) {
  const { colors } = useTheme();

  return (
    <View style={styles.inGameContainer}>
      <Text style={[styles.inGameScore, { color: colors.textPrimary }]}>
        {score}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.md,
  },
  scoreContainer: {
    alignItems: 'center',
  },
  score: {
    ...typography.score,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 20,
  },
  badgeText: {
    ...typography.buttonSmall,
    color: '#FFFFFF',
  },
  previousBest: {
    opacity: 0.7,
  },
  previousLabel: {
    ...typography.body,
  },
  inGameContainer: {
    alignItems: 'center',
  },
  inGameScore: {
    ...typography.scoreMedium,
  },
});
