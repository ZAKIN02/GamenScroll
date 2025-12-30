import React, { useEffect, useCallback, useRef, useState } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
  withSpring,
  withDelay,
  Easing,
  runOnJS,
  FadeIn,
  FadeOut,
  SlideInDown,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';
import { useHaptics } from '../../hooks/useHaptics';

// ============================================================================
// MILESTONE CELEBRATION - Dopamine hits at score thresholds
// 100 pts: Small celebration
// 500 pts: Medium celebration
// 1000 pts: Full celebration with all effects
// ============================================================================

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Milestone thresholds and their celebration configs
const MILESTONES = [
  { threshold: 100, label: '+100!', tier: 'small', color: '#14B8A6' },
  { threshold: 250, label: '+250!', tier: 'small', color: '#06B6D4' },
  { threshold: 500, label: '+500!', tier: 'medium', color: '#F97316' },
  { threshold: 750, label: '+750!', tier: 'medium', color: '#F59E0B' },
  { threshold: 1000, label: '1000!', tier: 'large', color: '#EF4444' },
  { threshold: 1500, label: '1500!', tier: 'large', color: '#EC4899' },
  { threshold: 2000, label: '2000!', tier: 'legendary', color: '#A855F7' },
  { threshold: 2500, label: '2500!', tier: 'legendary', color: '#8B5CF6' },
  { threshold: 3000, label: '3000!', tier: 'legendary', color: '#F59E0B' },
  { threshold: 5000, label: '5000!', tier: 'legendary', color: '#F59E0B' },
  { threshold: 10000, label: '10K!', tier: 'legendary', color: '#F59E0B' },
] as const;

type MilestoneTier = 'small' | 'medium' | 'large' | 'legendary';

interface MilestoneConfig {
  threshold: number;
  label: string;
  tier: MilestoneTier;
  color: string;
}

// Floating text that appears at milestone
interface FloatingTextProps {
  label: string;
  color: string;
  tier: MilestoneTier;
  onComplete: () => void;
}

function FloatingText({ label, color, tier, onComplete }: FloatingTextProps) {
  const scale = useSharedValue(0);
  const translateY = useSharedValue(0);
  const opacity = useSharedValue(1);
  const rotation = useSharedValue(0);

  const sizes = {
    small: 48,
    medium: 64,
    large: 80,
    legendary: 96,
  };

  useEffect(() => {
    // Entrance animation
    scale.value = withSpring(1.2, { damping: 6, stiffness: 200 }, () => {
      scale.value = withTiming(1, { duration: 150 });
    });

    // Slight rotation wiggle for larger tiers
    if (tier === 'large' || tier === 'legendary') {
      rotation.value = withSequence(
        withTiming(-5, { duration: 50 }),
        withTiming(5, { duration: 100 }),
        withTiming(-3, { duration: 80 }),
        withTiming(0, { duration: 70 })
      );
    }

    // Float up and fade out
    translateY.value = withDelay(
      400,
      withTiming(-80, { duration: 600, easing: Easing.out(Easing.cubic) })
    );

    opacity.value = withDelay(
      600,
      withTiming(0, { duration: 400 }, () => {
        runOnJS(onComplete)();
      })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { translateY: translateY.value },
      { rotate: `${rotation.value}deg` },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View style={[styles.floatingTextContainer, animStyle]}>
      <Text
        style={[
          styles.floatingText,
          {
            fontSize: sizes[tier],
            color: color,
            textShadowColor: color,
            textShadowRadius: tier === 'legendary' ? 20 : 10,
          },
        ]}
      >
        {label}
      </Text>
    </Animated.View>
  );
}

// Burst particles for higher tiers
interface ParticleBurstProps {
  color: string;
  count: number;
}

function ParticleBurst({ color, count }: ParticleBurstProps) {
  const particles = Array.from({ length: count }, (_, i) => ({
    id: i,
    angle: (i / count) * 360,
    delay: Math.random() * 100,
  }));

  return (
    <View style={styles.particleBurstContainer}>
      {particles.map((particle) => (
        <Particle
          key={particle.id}
          color={color}
          angle={particle.angle}
          delay={particle.delay}
        />
      ))}
    </View>
  );
}

interface ParticleProps {
  color: string;
  angle: number;
  delay: number;
}

function Particle({ color, angle, delay }: ParticleProps) {
  const scale = useSharedValue(0);
  const distance = useSharedValue(0);
  const opacity = useSharedValue(1);

  const radians = (angle * Math.PI) / 180;
  const baseDistance = 60 + Math.random() * 40;

  useEffect(() => {
    scale.value = withDelay(
      delay,
      withSequence(
        withSpring(1, { damping: 8, stiffness: 300 }),
        withDelay(200, withTiming(0, { duration: 300 }))
      )
    );

    distance.value = withDelay(
      delay,
      withTiming(baseDistance, {
        duration: 400,
        easing: Easing.out(Easing.cubic),
      })
    );

    opacity.value = withDelay(delay + 300, withTiming(0, { duration: 200 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: Math.cos(radians) * distance.value },
      { translateY: Math.sin(radians) * distance.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.particle,
        animStyle,
        { backgroundColor: color },
      ]}
    />
  );
}

// Star burst for legendary milestones
interface StarBurstProps {
  color: string;
}

function StarBurst({ color }: StarBurstProps) {
  const scale = useSharedValue(0);
  const rotation = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    scale.value = withSequence(
      withSpring(1.5, { damping: 4, stiffness: 150 }),
      withTiming(2, { duration: 400 })
    );

    rotation.value = withTiming(180, { duration: 800 });

    opacity.value = withDelay(
      400,
      withTiming(0, { duration: 400 })
    );
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: scale.value },
      { rotate: `${rotation.value}deg` },
    ],
    opacity: opacity.value,
  }));

  // Create star shape with multiple triangles
  const points = 8;
  const starPoints = Array.from({ length: points }, (_, i) => ({
    angle: (i / points) * 360,
    length: i % 2 === 0 ? 40 : 20,
  }));

  return (
    <Animated.View style={[styles.starBurstContainer, animStyle]}>
      {starPoints.map((point, i) => (
        <View
          key={i}
          style={[
            styles.starRay,
            {
              backgroundColor: color,
              height: point.length,
              transform: [{ rotate: `${point.angle}deg` }],
            },
          ]}
        />
      ))}
    </Animated.View>
  );
}

// ============================================================================
// MAIN MILESTONE CELEBRATION COMPONENT
// ============================================================================

interface MilestoneCelebrationProps {
  score: number;
  onFlash?: (color: string, intensity: number) => void;
  onShake?: (intensity: number) => void;
}

export function MilestoneCelebration({
  score,
  onFlash,
  onShake,
}: MilestoneCelebrationProps) {
  const { reducedMotion } = useTheme();
  const haptics = useHaptics();

  const [activeCelebration, setActiveCelebration] = useState<MilestoneConfig | null>(null);
  const reachedMilestones = useRef(new Set<number>());
  const prevScore = useRef(0);

  // Check for new milestones
  useEffect(() => {
    if (reducedMotion) return;
    if (score <= prevScore.current) {
      // Score reset (new game), clear reached milestones
      if (score < prevScore.current) {
        reachedMilestones.current.clear();
      }
      prevScore.current = score;
      return;
    }

    // Find highest milestone just passed
    const newMilestone = MILESTONES.slice()
      .reverse()
      .find(
        (m) =>
          score >= m.threshold &&
          prevScore.current < m.threshold &&
          !reachedMilestones.current.has(m.threshold)
      );

    if (newMilestone) {
      reachedMilestones.current.add(newMilestone.threshold);
      triggerCelebration(newMilestone);
    }

    prevScore.current = score;
  }, [score, reducedMotion]);

  const triggerCelebration = useCallback((milestone: MilestoneConfig) => {
    setActiveCelebration(milestone);

    // Tier-based effects
    switch (milestone.tier) {
      case 'small':
        haptics.lightTap();
        break;

      case 'medium':
        haptics.mediumTap();
        onFlash?.(milestone.color, 0.25);
        break;

      case 'large':
        haptics.heavyTap();
        onFlash?.(milestone.color, 0.35);
        onShake?.(5);
        break;

      case 'legendary':
        haptics.milestone();
        onFlash?.(milestone.color, 0.5);
        onShake?.(8);
        break;
    }
  }, [haptics, onFlash, onShake]);

  const handleCelebrationComplete = useCallback(() => {
    setActiveCelebration(null);
  }, []);

  if (!activeCelebration) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {/* Floating text */}
      <FloatingText
        label={activeCelebration.label}
        color={activeCelebration.color}
        tier={activeCelebration.tier}
        onComplete={handleCelebrationComplete}
      />

      {/* Particle burst for medium+ */}
      {(activeCelebration.tier === 'medium' ||
        activeCelebration.tier === 'large' ||
        activeCelebration.tier === 'legendary') && (
        <ParticleBurst
          color={activeCelebration.color}
          count={activeCelebration.tier === 'legendary' ? 16 : 12}
        />
      )}

      {/* Star burst for legendary */}
      {activeCelebration.tier === 'legendary' && (
        <StarBurst color={activeCelebration.color} />
      )}
    </View>
  );
}

// ============================================================================
// HOOK FOR PROGRAMMATIC MILESTONE TRIGGERS
// ============================================================================

export function useMilestoneCelebration() {
  const [manualTrigger, setManualTrigger] = useState<MilestoneConfig | null>(null);

  const celebrate = useCallback((threshold: number) => {
    const milestone = MILESTONES.find((m) => m.threshold === threshold);
    if (milestone) {
      setManualTrigger(milestone);
    }
  }, []);

  const clearTrigger = useCallback(() => {
    setManualTrigger(null);
  }, []);

  return {
    manualTrigger,
    celebrate,
    clearTrigger,
  };
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  floatingTextContainer: {
    position: 'absolute',
  },
  floatingText: {
    fontWeight: '900',
    textShadowOffset: { width: 0, height: 0 },
  },
  particleBurstContainer: {
    position: 'absolute',
    width: 1,
    height: 1,
  },
  particle: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  starBurstContainer: {
    position: 'absolute',
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  starRay: {
    position: 'absolute',
    width: 4,
    borderRadius: 2,
    transformOrigin: 'bottom',
  },
});

export { MILESTONES };
