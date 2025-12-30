import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withDelay,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Combo milestone colors
const COMBO_COLORS: Record<number, { primary: string; secondary: string; glow: string }> = {
  5: { primary: '#FBBF24', secondary: '#F59E0B', glow: 'rgba(251, 191, 36, 0.5)' },   // Gold/Yellow
  10: { primary: '#F97316', secondary: '#EA580C', glow: 'rgba(249, 115, 22, 0.5)' },  // Orange
  15: { primary: '#EF4444', secondary: '#DC2626', glow: 'rgba(239, 68, 68, 0.5)' },   // Red
  20: { primary: '#FFD700', secondary: '#FFA500', glow: 'rgba(255, 215, 0, 0.6)' },   // Pure Gold
};

interface Particle {
  id: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  delay: number;
  size: number;
  color: string;
}

interface ChainReactionCascadeProps {
  comboLevel: 5 | 10 | 15 | 20;
  position: { x: number; y: number };
  onComplete?: () => void;
}

const PARTICLE_COUNT = 20;

function generateParticles(level: number, position: { x: number; y: number }): Particle[] {
  const colors = COMBO_COLORS[level] || COMBO_COLORS[5];
  const particles: Particle[] = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.3;
    const distance = 80 + Math.random() * 120;
    const targetX = position.x + Math.cos(angle) * distance;
    const targetY = position.y - Math.sin(angle) * distance - 100; // Drift upward

    particles.push({
      id: i,
      startX: position.x,
      startY: position.y,
      targetX,
      targetY,
      delay: i * 20,
      size: 6 + Math.random() * 8,
      color: Math.random() > 0.5 ? colors.primary : colors.secondary,
    });
  }

  return particles;
}

const CascadeParticle = React.memo(function CascadeParticle({
  particle,
  onFinish,
}: {
  particle: Particle;
  onFinish?: () => void;
}) {
  const translateX = useSharedValue(particle.startX);
  const translateY = useSharedValue(particle.startY);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Initial burst
    scale.value = withDelay(
      particle.delay,
      withSequence(
        withSpring(1.5, { damping: 6, stiffness: 400 }),
        withTiming(0.8, { duration: 200 })
      )
    );

    // Move to target
    translateX.value = withDelay(
      particle.delay,
      withTiming(particle.targetX, {
        duration: 600,
        easing: Easing.out(Easing.cubic),
      })
    );

    translateY.value = withDelay(
      particle.delay,
      withTiming(particle.targetY, {
        duration: 800,
        easing: Easing.out(Easing.quad),
      })
    );

    // Fade out
    opacity.value = withDelay(
      particle.delay + 400,
      withTiming(0, { duration: 400 }, () => {
        if (onFinish) runOnJS(onFinish)();
      })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value - particle.size / 2 },
      { translateY: translateY.value - particle.size / 2 },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.particle,
        animStyle,
        {
          width: particle.size,
          height: particle.size,
          borderRadius: particle.size / 2,
          backgroundColor: particle.color,
          shadowColor: particle.color,
        },
      ]}
    />
  );
});

const ComboText = React.memo(function ComboText({
  level,
  position,
}: {
  level: number;
  position: { x: number; y: number };
}) {
  const colors = COMBO_COLORS[level] || COMBO_COLORS[5];
  const scale = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    // Pop in
    scale.value = withSequence(
      withSpring(1.3, { damping: 6, stiffness: 300 }),
      withSpring(1, { damping: 10 })
    );

    // Float up
    translateY.value = withDelay(200, withTiming(-60, { duration: 800 }));

    // Fade out
    opacity.value = withDelay(600, withTiming(0, { duration: 400 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { translateY: translateY.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.comboTextContainer,
        animStyle,
        { left: position.x - 50, top: position.y - 30 },
      ]}
    >
      <Text style={[styles.comboText, { color: colors.primary, textShadowColor: colors.glow }]}>
        {level}X
      </Text>
      <Text style={[styles.comboLabel, { color: colors.secondary }]}>COMBO!</Text>
    </Animated.View>
  );
});

export const ChainReactionCascade = React.memo(function ChainReactionCascade({
  comboLevel,
  position,
  onComplete,
}: ChainReactionCascadeProps) {
  const [particles] = useState(() => generateParticles(comboLevel, position));
  const [finishedCount, setFinishedCount] = useState(0);

  const handleParticleFinish = () => {
    setFinishedCount((prev) => {
      const newCount = prev + 1;
      if (newCount >= PARTICLE_COUNT && onComplete) {
        onComplete();
      }
      return newCount;
    });
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* Glow ring */}
      <GlowRing level={comboLevel} position={position} />

      {/* Particles */}
      {particles.map((particle, index) => (
        <CascadeParticle
          key={particle.id}
          particle={particle}
          onFinish={index === 0 ? handleParticleFinish : undefined}
        />
      ))}

      {/* Combo text */}
      <ComboText level={comboLevel} position={position} />
    </View>
  );
});

const GlowRing = React.memo(function GlowRing({
  level,
  position,
}: {
  level: number;
  position: { x: number; y: number };
}) {
  const colors = COMBO_COLORS[level] || COMBO_COLORS[5];
  const scale = useSharedValue(0.2);
  const opacity = useSharedValue(0.8);

  useEffect(() => {
    scale.value = withTiming(2.5, { duration: 600, easing: Easing.out(Easing.cubic) });
    opacity.value = withDelay(200, withTiming(0, { duration: 400 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.glowRing,
        animStyle,
        {
          left: position.x - 50,
          top: position.y - 50,
          borderColor: colors.primary,
          shadowColor: colors.glow,
        },
      ]}
    />
  );
});

const styles = StyleSheet.create({
  particle: {
    position: 'absolute',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
    elevation: 5,
  },
  comboTextContainer: {
    position: 'absolute',
    width: 100,
    alignItems: 'center',
  },
  comboText: {
    fontSize: 48,
    fontWeight: '900',
    letterSpacing: -2,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 20,
  },
  comboLabel: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 4,
    marginTop: -4,
  },
  glowRing: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 10,
  },
});

export default ChainReactionCascade;
