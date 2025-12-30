import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Pressable } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withDelay,
  withSequence,
} from 'react-native-reanimated';

interface DoubleTapHeartProps {
  children: React.ReactNode;
  onDoubleTap: () => void;
}

interface FloatingHeartProps {
  x: number;
  y: number;
}

const FloatingHeart = React.memo(function FloatingHeart({ x, y }: FloatingHeartProps) {
  const scale = useSharedValue(0);
  const opacity = useSharedValue(1);
  const translateY = useSharedValue(0);

  useEffect(() => {
    scale.value = withSequence(
      withSpring(1.4, { damping: 6, stiffness: 300 }),
      withSpring(1, { damping: 10 })
    );
    translateY.value = withTiming(-100, { duration: 800 });
    opacity.value = withDelay(400, withTiming(0, { duration: 400 }));
  }, []);

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  return (
    <Animated.View
      style={[
        styles.floatingHeart,
        animStyle,
        { left: x - 30, top: y - 30 },
      ]}
      pointerEvents="none"
    >
      <Feather name="heart" size={60} color="#EF4444" />
    </Animated.View>
  );
});

export const DoubleTapHeart = React.memo(function DoubleTapHeart({ children, onDoubleTap }: DoubleTapHeartProps) {
  const [hearts, setHearts] = useState<{ id: number; x: number; y: number }[]>([]);
  const lastTap = useRef<number>(0);
  const tapTimeout = useRef<NodeJS.Timeout | null>(null);

  const handlePress = useCallback((event: { nativeEvent: { locationX: number; locationY: number } }) => {
    const now = Date.now();
    const DOUBLE_TAP_DELAY = 300;

    if (now - lastTap.current < DOUBLE_TAP_DELAY) {
      if (tapTimeout.current) {
        clearTimeout(tapTimeout.current);
      }

      const { locationX, locationY } = event.nativeEvent;
      const heartId = now;

      setHearts(prev => [...prev, { id: heartId, x: locationX, y: locationY }]);
      onDoubleTap();

      setTimeout(() => {
        setHearts(prev => prev.filter(h => h.id !== heartId));
      }, 1000);
    }

    lastTap.current = now;
  }, [onDoubleTap]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable style={StyleSheet.absoluteFill} onPress={handlePress}>
        {children}
      </Pressable>

      {hearts.map(heart => (
        <FloatingHeart key={heart.id} x={heart.x} y={heart.y} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  floatingHeart: {
    position: 'absolute',
    zIndex: 100,
  },
});
