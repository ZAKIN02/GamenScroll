import React, { useEffect, useState } from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withDelay,
  withSequence,
  Easing,
  runOnJS,
} from 'react-native-reanimated';
import { useTheme } from '../../context/ThemeContext';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ConfettiPiece {
  id: number;
  x: number;
  color: string;
  size: number;
  rotation: number;
  delay: number;
  shape: 'circle' | 'square' | 'star';
}

interface ConfettiProps {
  trigger: boolean;
  onComplete?: () => void;
  colors?: string[];
  pieceCount?: number;
  duration?: number;
}

function generatePieces(count: number, colors: string[]): ConfettiPiece[] {
  const pieces: ConfettiPiece[] = [];
  const shapes: ConfettiPiece['shape'][] = ['circle', 'square', 'star'];

  for (let i = 0; i < count; i++) {
    pieces.push({
      id: i,
      x: Math.random() * SCREEN_WIDTH,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 6 + Math.random() * 8,
      rotation: Math.random() * 360,
      delay: Math.random() * 300,
      shape: shapes[Math.floor(Math.random() * shapes.length)],
    });
  }
  return pieces;
}

function ConfettiPieceComponent({
  piece,
  trigger,
  duration,
}: {
  piece: ConfettiPiece;
  trigger: boolean;
  duration: number;
}) {
  const translateY = useSharedValue(-50);
  const translateX = useSharedValue(0);
  const rotate = useSharedValue(piece.rotation);
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0);

  useEffect(() => {
    if (trigger) {
      // Reset
      translateY.value = -50;
      opacity.value = 0;
      scale.value = 0;

      // Animate
      opacity.value = withDelay(piece.delay, withSequence(
        withTiming(1, { duration: 100 }),
        withDelay(duration - 400, withTiming(0, { duration: 300 }))
      ));

      scale.value = withDelay(piece.delay, withSequence(
        withTiming(1.2, { duration: 150 }),
        withTiming(1, { duration: 100 })
      ));

      translateY.value = withDelay(
        piece.delay,
        withTiming(SCREEN_HEIGHT + 100, {
          duration: duration,
          easing: Easing.out(Easing.quad),
        })
      );

      translateX.value = withDelay(
        piece.delay,
        withTiming((Math.random() - 0.5) * 200, {
          duration: duration,
          easing: Easing.inOut(Easing.ease),
        })
      );

      rotate.value = withDelay(
        piece.delay,
        withTiming(piece.rotation + 720 + Math.random() * 360, {
          duration: duration,
          easing: Easing.out(Easing.ease),
        })
      );
    }
  }, [trigger]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { translateX: translateX.value },
      { rotate: `${rotate.value}deg` },
      { scale: scale.value },
    ],
    opacity: opacity.value,
  }));

  const getShapeStyle = () => {
    switch (piece.shape) {
      case 'circle':
        return { borderRadius: piece.size / 2 };
      case 'square':
        return { borderRadius: 2 };
      case 'star':
        return {
          borderRadius: 2,
          transform: [{ rotate: '45deg' }],
        };
      default:
        return {};
    }
  };

  return (
    <Animated.View
      style={[
        styles.piece,
        {
          left: piece.x,
          width: piece.size,
          height: piece.size,
          backgroundColor: piece.color,
          ...getShapeStyle(),
        },
        animatedStyle,
      ]}
    />
  );
}

export function Confetti({
  trigger,
  onComplete,
  colors,
  pieceCount = 25, // Reduced from 50 for better performance
  duration = 2500,
}: ConfettiProps) {
  const { colors: themeColors, reducedMotion } = useTheme();
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);
  const [isVisible, setIsVisible] = useState(false);

  // Skip confetti if reduced motion is enabled
  if (reducedMotion) {
    return null;
  }

  const confettiColors = colors || [
    themeColors.accent.reward,
    themeColors.accent.primary,
    '#FFD700', // Gold
    '#FF6B6B', // Coral
    '#4ECDC4', // Turquoise
    '#9B59B6', // Purple
  ];

  useEffect(() => {
    if (trigger) {
      setIsVisible(true);
      setPieces(generatePieces(pieceCount, confettiColors));

      // Clean up after animation
      const timer = setTimeout(() => {
        setIsVisible(false);
        onComplete?.();
      }, duration + 500);

      return () => clearTimeout(timer);
    }
  }, [trigger]);

  if (!isVisible) return null;

  return (
    <View style={styles.container} pointerEvents="none">
      {pieces.map((piece) => (
        <ConfettiPieceComponent
          key={piece.id}
          piece={piece}
          trigger={trigger}
          duration={duration}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1000,
  },
  piece: {
    position: 'absolute',
    top: 0,
  },
});
