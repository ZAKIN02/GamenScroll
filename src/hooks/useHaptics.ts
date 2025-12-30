import * as Haptics from 'expo-haptics';
import { useCallback, useRef } from 'react';

// ============================================================================
// ENHANCED HAPTIC FEEDBACK SYSTEM
// Based on Google Material Design haptics principles:
// - Timing: Haptics synchronized precisely with visual/audio cues
// - Patterns: Rhythmic sequences create satisfying textures
// - Restraint: Well-crafted haptics at key moments, not constant vibration
// ============================================================================

export function useHaptics() {
  // Debounce to prevent haptic fatigue
  const lastHapticTime = useRef<Record<string, number>>({});

  const debounce = useCallback((key: string, minDelay: number = 50): boolean => {
    const now = Date.now();
    const lastTime = lastHapticTime.current[key] || 0;
    if (now - lastTime < minDelay) return false;
    lastHapticTime.current[key] = now;
    return true;
  }, []);

  // Basic haptics
  const lightTap = useCallback(() => {
    if (!debounce('light')) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [debounce]);

  const mediumTap = useCallback(() => {
    if (!debounce('medium')) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [debounce]);

  const heavyTap = useCallback(() => {
    if (!debounce('heavy')) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  }, [debounce]);

  const mediumImpact = useCallback(() => {
    if (!debounce('mediumImpact')) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [debounce]);

  const success = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  const warning = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
  }, []);

  const error = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }, []);

  const selection = useCallback(() => {
    if (!debounce('selection', 30)) return;
    Haptics.selectionAsync();
  }, [debounce]);

  // ============================================================================
  // GAME-SPECIFIC HAPTIC PATTERNS
  // These create memorable, satisfying feedback for key game moments
  // ============================================================================

  // Game start - Quick "ready" tap, anticipation builder
  const gameStart = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }, 100);
  }, []);

  // Game win - Triumphant success pattern (ta-da-DA!)
  const gameWin = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 80);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 200);
  }, []);

  // Game lose - Soft disappointment, not punishing
  const gameLose = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 150);
  }, []);

  // Milestone achievement - Celebratory burst pattern
  const milestone = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 50);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 100);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 200);
  }, []);

  // ============================================================================
  // SCORE & COMBO HAPTICS
  // Variable feedback based on score magnitude = more dopamine
  // ============================================================================

  // Score popup - scales with points earned
  const scorePopup = useCallback((points: number) => {
    if (!debounce('score', 100)) return;

    if (points >= 100) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    } else if (points >= 50) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else if (points >= 10) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } else {
      Haptics.selectionAsync();
    }
  }, [debounce]);

  // Combo increase - escalating intensity
  const comboUp = useCallback((comboCount: number) => {
    if (!debounce('combo', 80)) return;

    if (comboCount >= 10) {
      // Big combo - double tap
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      }, 50);
    } else if (comboCount >= 5) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  }, [debounce]);

  // Combo break - descending pattern
  const comboBreak = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    }, 100);
  }, []);

  // ============================================================================
  // XP & LEVEL HAPTICS
  // ============================================================================

  // XP gain - quick satisfying tick
  const xpGain = useCallback((amount: number) => {
    if (!debounce('xp', 150)) return;

    if (amount >= 100) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } else {
      Haptics.selectionAsync();
    }
  }, [debounce]);

  // Level up - BIG celebration pattern
  const levelUp = useCallback(() => {
    // Rising pattern: light -> medium -> heavy -> success
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 80);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 160);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 220);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 260);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 350);
  }, []);

  // ============================================================================
  // STREAK HAPTICS
  // ============================================================================

  // Streak increase - warm encouraging tap
  const streakUp = useCallback((streakCount: number) => {
    if (streakCount >= 30) {
      // Major streak - celebration
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 100);
    } else if (streakCount >= 7) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 80);
    } else {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
  }, []);

  // Streak at risk warning - attention-getting pattern
  const streakWarning = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 200);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 300);
  }, []);

  // Streak lost - disappointing but not harsh
  const streakLost = useCallback(() => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }, []);

  // Streak freeze used - protective, reassuring
  const streakFreeze = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Soft);
    }, 100);
  }, []);

  // ============================================================================
  // ACHIEVEMENT & REWARD HAPTICS
  // ============================================================================

  // Achievement unlocked - triumphant pattern
  const achievementUnlocked = useCallback((rarity: 'common' | 'rare' | 'epic' | 'legendary') => {
    if (rarity === 'legendary') {
      // Maximum celebration
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 100);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 200);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 280);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 340);
      setTimeout(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 450);
    } else if (rarity === 'epic') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 100);
      setTimeout(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 200);
    } else if (rarity === 'rare') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setTimeout(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }, 100);
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  }, []);

  // Daily reward claim - mystery box opening feel
  const dailyRewardClaim = useCallback(() => {
    // Building anticipation
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), 100);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), 200);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 350);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 500);
  }, []);

  // Mystery box/variable reward - suspenseful pattern
  const mysteryReveal = useCallback(() => {
    // Drumroll effect
    const drumroll = [50, 100, 140, 170, 195, 215, 230, 245, 258, 270];
    drumroll.forEach((delay, i) => {
      setTimeout(() => {
        Haptics.impactAsync(
          i < 5 ? Haptics.ImpactFeedbackStyle.Light : Haptics.ImpactFeedbackStyle.Medium
        );
      }, delay);
    });
    // Big reveal
    setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    }, 350);
    setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }, 450);
  }, []);

  // ============================================================================
  // UI INTERACTION HAPTICS
  // ============================================================================

  // Button press - satisfying click
  const buttonPress = useCallback(() => {
    if (!debounce('button', 50)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [debounce]);

  // Swipe navigation - subtle page turn feel
  const swipeComplete = useCallback(() => {
    if (!debounce('swipe', 100)) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [debounce]);

  // Modal open/close
  const modalOpen = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const modalClose = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  // Toggle switch
  const toggleOn = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setTimeout(() => {
      Haptics.selectionAsync();
    }, 50);
  }, []);

  const toggleOff = useCallback(() => {
    Haptics.selectionAsync();
  }, []);

  return {
    // Basic
    lightTap,
    mediumTap,
    heavyTap,
    mediumImpact,
    success,
    warning,
    error,
    selection,

    // Game
    gameStart,
    gameWin,
    gameLose,
    milestone,

    // Score & Combo
    scorePopup,
    comboUp,
    comboBreak,

    // XP & Level
    xpGain,
    levelUp,

    // Streak
    streakUp,
    streakWarning,
    streakLost,
    streakFreeze,

    // Achievements & Rewards
    achievementUnlocked,
    dailyRewardClaim,
    mysteryReveal,

    // UI
    buttonPress,
    swipeComplete,
    modalOpen,
    modalClose,
    toggleOn,
    toggleOff,
  };
}
