import React, { useEffect, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSequence,
  FadeIn,
  FadeOut,
  interpolate,
} from 'react-native-reanimated';

interface SwipeHintProps {
  visible: boolean;
}

export const SwipeHint = React.memo(function SwipeHint({ visible }: SwipeHintProps) {
  const arrowY = useSharedValue(0);
  const glowOpacity = useSharedValue(0);
  const bounceCount = useRef(0);

  useEffect(() => {
    if (!visible) return;

    const bounce = () => {
      arrowY.value = withSequence(
        withTiming(-8, { duration: 400 }),
        withTiming(0, { duration: 400 })
      );

      bounceCount.current += 1;

      if (bounceCount.current === 3) {
        glowOpacity.value = withTiming(1, { duration: 600 });
      }
    };

    const initialDelay = setTimeout(() => {
      bounce();
    }, 1200);

    const bounceInterval = setInterval(bounce, 900);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(bounceInterval);
      bounceCount.current = 0;
    };
  }, [visible]);

  const arrowStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: arrowY.value }],
  }));

  const textStyle = useAnimatedStyle(() => ({
    textShadowColor: `rgba(255,255,255,${glowOpacity.value * 0.5})`,
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: interpolate(glowOpacity.value, [0, 1], [0, 8]),
  }));

  if (!visible) return null;

  return (
    <Animated.View
      entering={FadeIn.delay(1000).duration(500)}
      exiting={FadeOut.duration(300).withCallback(() => {
        arrowY.value = 0;
        glowOpacity.value = 0;
      })}
      style={styles.swipeHintContainer}
    >
      <View style={styles.swipeHintPill}>
        <Animated.View style={[styles.swipeArrow, arrowStyle]}>
          <Feather name="chevron-up" size={20} color="rgba(255,255,255,0.6)" />
        </Animated.View>
        <Animated.Text style={[styles.swipeHintText, textStyle]}>
          Sveip for neste
        </Animated.Text>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  swipeHintContainer: {
    alignItems: 'center',
  },
  swipeHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  swipeArrow: {
    marginTop: -2,
  },
  swipeHintText: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: '500',
  },
});
