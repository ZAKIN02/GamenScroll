import React, { useEffect, useMemo } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  withDelay,
  Easing,
  interpolate,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface Particle {
  id: number;
  x: number;
  y: number;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

interface ParticleBackgroundProps {
  particleCount?: number;
  color?: string;
  intensity?: 'calm' | 'normal' | 'energetic';
}

// Generate random particles
function generateParticles(count: number, intensity: string): Particle[] {
  const particles: Particle[] = [];

  const durationRange = intensity === 'calm'
    ? [15000, 25000]
    : intensity === 'energetic'
    ? [5000, 10000]
    : [8000, 15000];

  for (let i = 0; i < count; i++) {
    particles.push({
      id: i,
      x: Math.random() * SCREEN_WIDTH,
      y: Math.random() * SCREEN_HEIGHT,
      size: 2 + Math.random() * 4,
      duration: durationRange[0] + Math.random() * (durationRange[1] - durationRange[0]),
      delay: Math.random() * 5000,
      opacity: 0.1 + Math.random() * 0.3,
    });
  }
  return particles;
}

function FloatingParticle({ particle, color }: { particle: Particle; color: string }) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      particle.delay,
      withRepeat(
        withTiming(1, {
          duration: particle.duration,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true
      )
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => {
    const translateY = interpolate(progress.value, [0, 1], [0, -100]);
    const translateX = interpolate(progress.value, [0, 0.5, 1], [0, 20, 0]);
    const scale = interpolate(progress.value, [0, 0.5, 1], [1, 1.3, 1]);
    const opacity = interpolate(progress.value, [0, 0.3, 0.7, 1], [0, particle.opacity, particle.opacity, 0]);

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
        styles.particle,
        {
          left: particle.x,
          top: particle.y,
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: color,
        },
        animatedStyle,
      ]}
    />
  );
}

export function ParticleBackground({
  particleCount = 8, // Reduced from 20 for better performance
  color,
  intensity = 'calm',
}: ParticleBackgroundProps) {
  const { colors, chillMode, reducedMotion } = useTheme();
  const particleColor = color || colors.accent.primary;

  // Skip particles entirely if reduced motion is enabled
  if (reducedMotion) {
    return null;
  }

  // Reduce particles in chill mode
  const actualCount = chillMode ? Math.floor(particleCount / 2) : particleCount;

  const particles = useMemo(
    () => generateParticles(actualCount, intensity),
    [actualCount, intensity]
  );

  return (
    <View style={styles.container} pointerEvents="none">
      {particles.map((particle) => (
        <FloatingParticle
          key={particle.id}
          particle={particle}
          color={particleColor}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  particle: {
    position: 'absolute',
  },
});
