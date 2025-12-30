import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  withSpring,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

// ============================================================================
// FLOATING POINTS - Arcade-style "+X" score popups
// Creates satisfying visual feedback for every score increment
// ============================================================================

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Point value color tiers
const getPointColor = (points: number, comboMultiplier: number = 1): string => {
  if (comboMultiplier >= 15) return '#EF4444'; // Legendary combo - red
  if (comboMultiplier >= 10) return '#F59E0B'; // Gold combo
  if (comboMultiplier >= 5) return '#F97316';  // Orange combo
  if (points >= 100) return '#A855F7';         // Big points - purple
  if (points >= 50) return '#14B8A6';          // Medium points - teal
  return '#F59E0B';                            // Normal - gold
};

// Point size based on value
const getPointSize = (points: number, comboMultiplier: number = 1): number => {
  if (comboMultiplier >= 10 || points >= 100) return 32;
  if (comboMultiplier >= 5 || points >= 50) return 28;
  return 24;
};

interface FloatingPointProps {
  id: string;
  points: number;
  comboMultiplier: number;
  startX: number;
  startY: number;
  onComplete: (id: string) => void;
}

function FloatingPoint({
  id,
  points,
  comboMultiplier,
  startX,
  startY,
  onComplete,
}: FloatingPointProps) {
  const { reducedMotion } = useTheme();

  const translateY = useSharedValue(0);
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);

  const color = getPointColor(points, comboMultiplier);
  const fontSize = getPointSize(points, comboMultiplier);

  useEffect(() => {
    if (reducedMotion) {
      // Simple fade for reduced motion
      opacity.value = withTiming(0, { duration: 500 }, () => {
        runOnJS(onComplete)(id);
      });
      return;
    }

    // Pop in
    scale.value = withSequence(
      withSpring(1.3, { damping: 6, stiffness: 300 }),
      withSpring(1, { damping: 10 })
    );

    // Float up
    translateY.value = withTiming(-80, {
      duration: 700,
      easing: Easing.out(Easing.cubic),
    });

    // Fade out
    opacity.value = withTiming(0, {
      duration: 700,
      easing: Easing.in(Easing.quad),
    }, () => {
      runOnJS(onComplete)(id);
    });
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  const text = comboMultiplier > 1
    ? `+${points} (${comboMultiplier}x)`
    : `+${points}`;

  return (
    <Animated.View
      style={[
        styles.floatingPoint,
        animStyle,
        {
          left: startX,
          top: startY,
        },
      ]}
    >
      <Text
        style={[
          styles.pointText,
          {
            color,
            fontSize,
            textShadowColor: color,
            textShadowRadius: comboMultiplier >= 5 ? 12 : 6,
          },
        ]}
      >
        {text}
      </Text>
    </Animated.View>
  );
}

// ============================================================================
// FLOATING POINTS CONTAINER
// ============================================================================

interface PointPopup {
  id: string;
  points: number;
  comboMultiplier: number;
  x: number;
  y: number;
}

interface FloatingPointsProps {
  score: number;
  comboMultiplier?: number;
  // Position relative to screen - default is center-bottom
  anchorX?: number;
  anchorY?: number;
}

export function FloatingPoints({
  score,
  comboMultiplier = 1,
  anchorX = SCREEN_WIDTH / 2,
  anchorY = SCREEN_HEIGHT - 150,
}: FloatingPointsProps) {
  const [popups, setPopups] = useState<PointPopup[]>([]);
  const prevScore = useRef(score);
  const idCounter = useRef(0);

  useEffect(() => {
    const diff = score - prevScore.current;

    if (diff > 0) {
      // Create new popup
      const newPopup: PointPopup = {
        id: `popup-${idCounter.current++}`,
        points: diff,
        comboMultiplier,
        // Add slight random offset for stacking
        x: anchorX + (Math.random() - 0.5) * 40,
        y: anchorY + (Math.random() - 0.5) * 20,
      };

      setPopups((prev) => [...prev, newPopup]);
    }

    prevScore.current = score;
  }, [score, comboMultiplier, anchorX, anchorY]);

  const handleComplete = useCallback((id: string) => {
    setPopups((prev) => prev.filter((p) => p.id !== id));
  }, []);

  return (
    <View style={styles.container} pointerEvents="none">
      {popups.map((popup) => (
        <FloatingPoint
          key={popup.id}
          id={popup.id}
          points={popup.points}
          comboMultiplier={popup.comboMultiplier}
          startX={popup.x}
          startY={popup.y}
          onComplete={handleComplete}
        />
      ))}
    </View>
  );
}

// ============================================================================
// STYLES
// ============================================================================

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 500,
  },
  floatingPoint: {
    position: 'absolute',
    transform: [{ translateX: -50 }], // Center horizontally
  },
  pointText: {
    fontWeight: '900',
    textAlign: 'center',
    textShadowOffset: { width: 0, height: 0 },
  },
});
