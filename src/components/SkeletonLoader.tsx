import React, { useEffect } from 'react';
import { View, StyleSheet, Dimensions, ViewStyle, DimensionValue } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { borderRadius } from '../theme/spacing';

// ============================================================================
// SKELETON LOADER - Shimmer effect for loading states
// Creates premium loading experience with animated shimmer
// ============================================================================

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const SHIMMER_WIDTH = SCREEN_WIDTH * 2;

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: ViewStyle;
}

// Single skeleton element with shimmer
export function Skeleton({
  width = '100%',
  height = 20,
  borderRadius: br = borderRadius.md,
  style,
}: SkeletonProps) {
  const { colors, reducedMotion, isDark } = useTheme();
  const shimmerX = useSharedValue(-SHIMMER_WIDTH);

  useEffect(() => {
    if (reducedMotion) return;

    shimmerX.value = withRepeat(
      withTiming(SCREEN_WIDTH, {
        duration: 1500,
        easing: Easing.linear,
      }),
      -1, // Infinite repeat
      false // Don't reverse
    );
  }, [reducedMotion]);

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: shimmerX.value }],
  }));

  const baseColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)';
  const highlightColor = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.02)';

  return (
    <View
      style={[
        styles.skeleton,
        {
          width,
          height,
          borderRadius: br,
          backgroundColor: baseColor,
        },
        style,
      ]}
    >
      {!reducedMotion && (
        <Animated.View style={[styles.shimmer, shimmerStyle]}>
          <LinearGradient
            colors={['transparent', highlightColor, 'transparent']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.shimmerGradient}
          />
        </Animated.View>
      )}
    </View>
  );
}

// Game card skeleton - matches game card layout
export function GameCardSkeleton() {
  const { colors } = useTheme();

  return (
    <View style={[styles.gameCard, { backgroundColor: colors.surface }]}>
      {/* Full card shimmer background */}
      <View style={StyleSheet.absoluteFill}>
        <Skeleton width="100%" height={600} borderRadius={0} />
      </View>

      {/* Header skeleton */}
      <View style={styles.cardHeader}>
        <Skeleton width={120} height={24} />
        <Skeleton width={60} height={20} borderRadius={borderRadius.full} />
      </View>

      {/* Center play button skeleton */}
      <View style={styles.cardCenter}>
        <Skeleton width={80} height={80} borderRadius={40} />
      </View>

      {/* Footer skeleton */}
      <View style={styles.cardFooter}>
        <Skeleton width={100} height={32} />
      </View>
    </View>
  );
}

// Feed loading skeleton - full screen
export function FeedLoadingSkeleton() {
  const { colors } = useTheme();

  return (
    <View style={[styles.feedContainer, { backgroundColor: colors.background }]}>
      <View style={styles.feedContent}>
        {/* Loading indicator with pulse */}
        <PulsingLoader />

        {/* Loading text */}
        <View style={styles.loadingTextContainer}>
          <Skeleton width={140} height={18} />
        </View>
      </View>
    </View>
  );
}

// Pulsing loader - branded loading animation
function PulsingLoader() {
  const { colors, reducedMotion } = useTheme();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(0.6);

  useEffect(() => {
    if (reducedMotion) return;

    scale.value = withRepeat(
      withTiming(1.2, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
    opacity.value = withRepeat(
      withTiming(1, { duration: 800, easing: Easing.inOut(Easing.ease) }),
      -1,
      true
    );
  }, [reducedMotion]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <View style={styles.pulsingLoaderContainer}>
      {/* Outer ring */}
      <Animated.View
        style={[
          styles.pulsingRing,
          pulseStyle,
          { borderColor: colors.accent.primary },
        ]}
      />
      {/* Inner dot */}
      <View
        style={[
          styles.pulsingDot,
          { backgroundColor: colors.accent.primary },
        ]}
      />
    </View>
  );
}

// Stats skeleton row - for profile/game over screens
export function StatsRowSkeleton({ count = 3 }: { count?: number }) {
  return (
    <View style={styles.statsRow}>
      {Array.from({ length: count }).map((_, i) => (
        <View key={i} style={styles.statItem}>
          <Skeleton width={60} height={28} />
          <Skeleton width={40} height={14} style={{ marginTop: 8 }} />
        </View>
      ))}
    </View>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  skeleton: {
    overflow: 'hidden',
  },
  shimmer: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: SHIMMER_WIDTH,
  },
  shimmerGradient: {
    flex: 1,
    width: SHIMMER_WIDTH / 2,
  },

  // Game card skeleton
  gameCard: {
    flex: 1,
    position: 'relative',
  },
  cardHeader: {
    position: 'absolute',
    top: 60,
    left: 20,
    right: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardCenter: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -40,
    marginTop: -40,
  },
  cardFooter: {
    position: 'absolute',
    bottom: 80,
    left: 0,
    right: 0,
    alignItems: 'center',
  },

  // Feed loading
  feedContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  feedContent: {
    alignItems: 'center',
    gap: 24,
  },
  loadingTextContainer: {
    alignItems: 'center',
  },

  // Pulsing loader
  pulsingLoaderContainer: {
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulsingRing: {
    position: 'absolute',
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
  },
  pulsingDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },

  // Stats row
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    paddingHorizontal: 20,
  },
  statItem: {
    alignItems: 'center',
  },
});
