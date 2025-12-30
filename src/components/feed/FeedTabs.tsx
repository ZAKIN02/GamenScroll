import React, { useEffect } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  interpolate,
} from 'react-native-reanimated';

export type FeedMode = 'foryou' | 'trending';

interface FeedTabsProps {
  activeTab: FeedMode;
  onTabChange: (tab: FeedMode) => void;
}

export const FeedTabs = React.memo(function FeedTabs({ activeTab, onTabChange }: FeedTabsProps) {
  const forYouOpacity = useSharedValue(activeTab === 'foryou' ? 1 : 0.5);
  const trendingOpacity = useSharedValue(activeTab === 'trending' ? 1 : 0.5);

  useEffect(() => {
    forYouOpacity.value = withTiming(activeTab === 'foryou' ? 1 : 0.5, { duration: 200 });
    trendingOpacity.value = withTiming(activeTab === 'trending' ? 1 : 0.5, { duration: 200 });
  }, [activeTab]);

  const forYouStyle = useAnimatedStyle(() => ({
    opacity: forYouOpacity.value,
    transform: [{ scale: interpolate(forYouOpacity.value, [0.5, 1], [0.95, 1]) }],
  }));

  const trendingStyle = useAnimatedStyle(() => ({
    opacity: trendingOpacity.value,
    transform: [{ scale: interpolate(trendingOpacity.value, [0.5, 1], [0.95, 1]) }],
  }));

  return (
    <View style={styles.feedTabs}>
      <Pressable onPress={() => onTabChange('foryou')}>
        <Animated.Text style={[styles.feedTabText, forYouStyle]}>
          For deg
        </Animated.Text>
      </Pressable>
      <Text style={styles.feedTabSeparator}>|</Text>
      <Pressable onPress={() => onTabChange('trending')}>
        <Animated.Text style={[styles.feedTabText, trendingStyle]}>
          Trending
        </Animated.Text>
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  feedTabs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  feedTabText: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  feedTabSeparator: {
    color: 'rgba(255,255,255,0.3)',
    fontSize: 16,
  },
});
