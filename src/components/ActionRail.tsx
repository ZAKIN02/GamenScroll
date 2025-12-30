import React from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../context/ThemeContext';
import { spacing, borderRadius } from '../theme/spacing';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

interface ActionRailProps {
  onBookmark: () => void;
  onShare: () => void;
  onInfo: () => void;
  isBookmarked?: boolean;
}

interface ActionButtonProps {
  icon: keyof typeof Feather.glyphMap;
  onPress: () => void;
  isActive?: boolean;
  activeColor?: string;
}

function ActionButton({ icon, onPress, isActive, activeColor }: ActionButtonProps) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.9, { damping: 15, stiffness: 400 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 400 });
  };

  const handlePress = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const iconColor = isActive && activeColor ? activeColor : colors.textSecondary;

  return (
    <AnimatedPressable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[styles.button, animatedStyle]}
    >
      <View
        style={[
          styles.buttonInner,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        <Feather name={icon} size={22} color={iconColor} />
      </View>
    </AnimatedPressable>
  );
}

export function ActionRail({
  onBookmark,
  onShare,
  onInfo,
  isBookmarked = false,
}: ActionRailProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.container}>
      <ActionButton
        icon={isBookmarked ? 'bookmark' : 'bookmark'}
        onPress={onBookmark}
        isActive={isBookmarked}
        activeColor={colors.accent.reward}
      />
      <ActionButton icon="share" onPress={onShare} />
      <ActionButton icon="info" onPress={onInfo} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: spacing.actionRailGap,
  },
  button: {
    // Wrapper for animation
  },
  buttonInner: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
});
