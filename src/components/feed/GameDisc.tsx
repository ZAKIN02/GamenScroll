import React, { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

interface GameDiscProps {
  isPlaying: boolean;
  gameName: string;
  accentColor?: string;
}

function hexToRgba(hex: string, alpha: number) {
  const normalized = hex.replace('#', '');
  if (normalized.length !== 6) {
    return `rgba(0, 0, 0, ${alpha})`;
  }
  const r = parseInt(normalized.slice(0, 2), 16);
  const g = parseInt(normalized.slice(2, 4), 16);
  const b = parseInt(normalized.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const GameDisc = React.memo(function GameDisc({
  isPlaying,
  gameName,
  accentColor,
}: GameDiscProps) {
  const rotation = useSharedValue(0);
  const { reducedMotion } = useTheme();
  const coreColor = accentColor || '#14B8A6';
  const ringColor = hexToRgba(coreColor, 0.35);

  useEffect(() => {
    if (isPlaying && !reducedMotion) {
      rotation.value = withRepeat(
        withTiming(rotation.value + 360, { duration: 8000, easing: Easing.linear }),
        -1,
        false
      );
    }
  }, [isPlaying, reducedMotion]);

  const discStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const initial = gameName?.charAt(0)?.toUpperCase() || 'G';

  return (
    <View style={styles.gameDiscContainer}>
      <Animated.View style={[styles.gameDisc, discStyle]}>
        <View style={[styles.gameDiscInner, { backgroundColor: coreColor }]}>
          <Text style={styles.gameDiscText}>{initial}</Text>
        </View>
      </Animated.View>
      <View style={[styles.gameDiscRing, { borderColor: ringColor }]} />
    </View>
  );
});

const styles = StyleSheet.create({
  gameDiscContainer: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameDisc: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1A1D26',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: '#2A2D36',
  },
  gameDiscInner: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameDiscText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },
  gameDiscRing: {
    position: 'absolute',
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.2)',
  },
});
