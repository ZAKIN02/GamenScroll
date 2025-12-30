import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { spacing } from '../theme/spacing';

interface TimerProps {
  startTime: number; // Timestamp when session started
  gamesPlayed: number;
  totalGames?: number;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function Timer({ startTime, gamesPlayed, totalGames = 10 }: TimerProps) {
  const { colors } = useTheme();
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const elapsedSeconds = Math.floor((now - startTime) / 1000);
      setElapsed(elapsedSeconds);
    }, 1000);

    return () => clearInterval(interval);
  }, [startTime]);

  return (
    <View style={styles.container}>
      <View style={styles.timerSection}>
        <Feather name="clock" size={14} color={colors.textSecondary} />
        <Text style={[styles.timerText, { color: colors.textSecondary }]}>
          {formatTime(elapsed)}
        </Text>
      </View>
      <View style={[styles.divider, { backgroundColor: colors.textTertiary }]} />
      <Text style={[styles.counterText, { color: colors.textSecondary }]}>
        {gamesPlayed}/{totalGames}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  timerSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  timerText: {
    ...typography.timer,
  },
  divider: {
    width: 1,
    height: 16,
    opacity: 0.3,
  },
  counterText: {
    ...typography.timer,
  },
});
