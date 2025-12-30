import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withSequence,
  interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

interface FloatingScoreProps {
  score: number;
  combo: number;
  multiplier: number;
  accentColor?: string;
}

export const FloatingScore = React.memo(function FloatingScore({
  score,
  combo,
  multiplier,
  accentColor,
}: FloatingScoreProps) {
  const { colors, isDark } = useTheme();
  const prevScore = useRef(score);
  const scoreScale = useSharedValue(1);
  const comboOpacity = useSharedValue(combo > 1 ? 1 : 0);
  const scoreAccent = accentColor || colors.accent.primary;
  const pillColor = isDark ? 'rgba(13, 19, 33, 0.85)' : 'rgba(255, 255, 255, 0.9)';

  useEffect(() => {
    if (score > prevScore.current) {
      scoreScale.value = withSequence(
        withSpring(1.15, { damping: 8, stiffness: 400 }),
        withSpring(1, { damping: 12, stiffness: 200 })
      );
    }
    prevScore.current = score;
  }, [score]);

  useEffect(() => {
    comboOpacity.value = withTiming(combo > 1 ? 1 : 0, { duration: 200 });
  }, [combo]);

  const scoreAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scoreScale.value }],
  }));

  const comboAnimStyle = useAnimatedStyle(() => ({
    opacity: comboOpacity.value,
    transform: [{ scale: interpolate(comboOpacity.value, [0, 1], [0.8, 1]) }],
  }));

  return (
    <View style={styles.floatingScoreContainer}>
      <View style={[styles.scoreGlass, { backgroundColor: pillColor, borderColor: colors.border }]}>
        <View style={[styles.scoreAccent, { backgroundColor: scoreAccent }]} />
        <Animated.Text style={[styles.scoreValue, scoreAnimStyle, { color: colors.textPrimary }]}>
          {score.toLocaleString()}
        </Animated.Text>
      </View>

      <Animated.View style={[styles.comboContainer, comboAnimStyle]}>
        <View style={[styles.comboBadge, { backgroundColor: colors.accent.reward }]}>
          <Text style={styles.comboText}>{combo}x</Text>
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  floatingScoreContainer: {
    alignItems: 'center',
  },
  scoreGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 24,
    minWidth: 120,
    borderWidth: 1,
  },
  scoreAccent: {
    width: 4,
    height: 18,
    borderRadius: 2,
    marginRight: 10,
  },
  scoreValue: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -1,
  },
  comboContainer: {
    position: 'absolute',
    right: -30,
    top: -8,
  },
  comboBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  comboText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
});
