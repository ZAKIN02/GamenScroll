/**
 * FloatingPoints Component
 *
 * Animated score popup that floats up and fades out
 */

import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, Easing } from 'react-native';

interface FloatingPointsProps {
  points: number;
  x: number;
  y: number;
  color?: string;
  onComplete?: () => void;
}

const FloatingPoints: React.FC<FloatingPointsProps> = ({
  points,
  x,
  y,
  color = '#FFFFFF',
  onComplete,
}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;
  const translateYAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      // Scale up with bounce
      Animated.sequence([
        Animated.spring(scaleAnim, {
          toValue: 1.3,
          friction: 4,
          tension: 200,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
      ]),
      // Float up
      Animated.timing(translateYAnim, {
        toValue: -60,
        duration: 1000,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      // Fade out after delay
      Animated.sequence([
        Animated.delay(500),
        Animated.timing(opacityAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      onComplete?.();
    });
  }, [scaleAnim, opacityAnim, translateYAnim, onComplete]);

  const prefix = points >= 0 ? '+' : '';

  return (
    <Animated.View
      style={[
        styles.container,
        {
          left: x - 30,
          top: y - 15,
          opacity: opacityAnim,
          transform: [
            { scale: scaleAnim },
            { translateY: translateYAnim },
          ],
        },
      ]}
      pointerEvents="none"
    >
      <Text style={[styles.text, { color, textShadowColor: color }]}>
        {prefix}{points}
      </Text>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    width: 60,
    alignItems: 'center',
    zIndex: 1000,
  },
  text: {
    fontSize: 24,
    fontWeight: '700',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
});

export default FloatingPoints;
