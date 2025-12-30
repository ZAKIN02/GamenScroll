import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Modal as RNModal,
  ScrollView,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  withSpring,
  FadeIn,
  FadeOut,
} from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { typography } from '../theme/typography';
import { spacing, borderRadius } from '../theme/spacing';
import { Button } from './Button';

interface ModalProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  showCloseButton?: boolean;
}

export function Modal({
  visible,
  onClose,
  title,
  children,
  showCloseButton = true,
}: ModalProps) {
  const { colors } = useTheme();

  return (
    <RNModal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={[styles.overlay, { backgroundColor: colors.overlay.dark }]}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <Animated.View
          entering={FadeIn.springify().damping(15)}
          exiting={FadeOut}
          style={[
            styles.content,
            { backgroundColor: colors.surface, borderColor: colors.border },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {title}
            </Text>
            {showCloseButton && (
              <Pressable onPress={onClose} style={styles.closeButton}>
                <Feather name="x" size={24} color={colors.textSecondary} />
              </Pressable>
            )}
          </View>
          <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </RNModal>
  );
}

// Game Info Modal specifically
interface GameInfoModalProps {
  visible: boolean;
  onClose: () => void;
  game: {
    displayName: string;
    description: string | null;
    controls: string | null;
    durationSeconds: number | null;
  } | null;
}

export function GameInfoModal({ visible, onClose, game }: GameInfoModalProps) {
  const { colors } = useTheme();

  if (!game) return null;

  return (
    <Modal visible={visible} onClose={onClose} title={game.displayName}>
      <View style={styles.infoSection}>
        <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
          Description
        </Text>
        <Text style={[styles.sectionText, { color: colors.textPrimary }]}>
          {game.description || 'No description available.'}
        </Text>
      </View>

      {game.controls && (
        <View style={styles.infoSection}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Controls
          </Text>
          <Text style={[styles.sectionText, { color: colors.textPrimary }]}>
            {game.controls}
          </Text>
        </View>
      )}

      {game.durationSeconds && (
        <View style={styles.infoSection}>
          <Text style={[styles.sectionTitle, { color: colors.textSecondary }]}>
            Duration
          </Text>
          <Text style={[styles.sectionText, { color: colors.textPrimary }]}>
            {game.durationSeconds} seconds
          </Text>
        </View>
      )}

      <View style={styles.footer}>
        <Button onPress={onClose} variant="secondary" fullWidth>
          Got it
        </Button>
      </View>
    </Modal>
  );
}

// Confirmation Modal
interface ConfirmModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
}

export function ConfirmModal({
  visible,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
}: ConfirmModalProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} onClose={onClose} title={title} showCloseButton={false}>
      <Text style={[styles.confirmMessage, { color: colors.textSecondary }]}>
        {message}
      </Text>
      <View style={styles.confirmButtons}>
        <Button onPress={onClose} variant="secondary" style={styles.confirmButton}>
          {cancelText}
        </Button>
        <Button onPress={onConfirm} variant="primary" style={styles.confirmButton}>
          {confirmText}
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.screenPadding,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  content: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.lg,
    paddingBottom: spacing.md,
  },
  title: {
    ...typography.h2,
    flex: 1,
  },
  closeButton: {
    padding: spacing.xs,
    marginLeft: spacing.md,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  infoSection: {
    marginBottom: spacing.lg,
  },
  sectionTitle: {
    ...typography.captionMedium,
    marginBottom: spacing.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  sectionText: {
    ...typography.body,
  },
  footer: {
    marginTop: spacing.md,
  },
  confirmMessage: {
    ...typography.body,
    marginBottom: spacing.lg,
  },
  confirmButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  confirmButton: {
    flex: 1,
  },
});
