import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Debounce utility
function debounce<T extends (...args: any[]) => any>(fn: T, delay: number): T {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  return ((...args: Parameters<T>) => {
    if (timeoutId) clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  }) as T;
}

// ============================================================================
// GAMIFICATION SYSTEM - Designed for Maximum Engagement
// Based on TikTok, Duolingo, and hyper-casual game psychology
// ============================================================================

// Types
export interface StreakData {
  current: number;
  longest: number;
  lastActiveDate: string | null;
  freezesAvailable: number;
  freezeUsedToday: boolean;
  milestones: number[]; // Days achieved: 7, 14, 30, 60, 100, 365
}

export interface XPData {
  total: number;
  level: number;
  currentLevelXP: number;
  xpToNextLevel: number;
  todayXP: number;
  weeklyXP: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  unlockedAt: string | null;
  progress: number;
  target: number;
  xpReward: number;
}

export interface DailyReward {
  day: number;
  type: 'xp' | 'freeze' | 'mystery' | 'multiplier';
  amount: number;
  claimed: boolean;
}

export interface ComboData {
  current: number;
  multiplier: number;
  maxToday: number;
  expiresAt: number | null;
}

export interface GamificationState {
  streak: StreakData;
  xp: XPData;
  achievements: Achievement[];
  dailyRewards: DailyReward[];
  dailyRewardDay: number;
  combo: ComboData;
  totalGamesPlayed: number;
  perfectGames: number;
  lastSessionScore: number;
}

interface GamificationContextValue extends GamificationState {
  // Actions
  recordGamePlayed: (score: number, isPerfect?: boolean) => void;
  claimDailyReward: () => Promise<DailyReward | null>;
  useStreakFreeze: () => boolean;
  getNextMilestone: () => number | null;
  addCombo: () => void;
  resetCombo: () => void;

  // Computed
  isStreakAtRisk: boolean;
  canClaimDailyReward: boolean;
  streakMultiplier: number;
  comboMultiplier: number;

  // Events
  pendingRewards: PendingReward[];
  clearPendingReward: (id: string) => void;
}

export interface PendingReward {
  id: string;
  type: 'xp' | 'level_up' | 'achievement' | 'streak_milestone' | 'daily' | 'combo';
  title: string;
  subtitle?: string;
  value?: number;
  icon?: string;
  rarity?: string;
}

const GamificationContext = createContext<GamificationContextValue | undefined>(undefined);

// XP Level calculation (exponential curve like RPGs)
const XP_BASE = 100;
const XP_MULTIPLIER = 1.5;

function xpForLevel(level: number): number {
  return Math.floor(XP_BASE * Math.pow(XP_MULTIPLIER, level - 1));
}

function levelFromTotalXP(totalXP: number): { level: number; currentXP: number; toNext: number } {
  let level = 1;
  let xpRemaining = totalXP;

  while (xpRemaining >= xpForLevel(level)) {
    xpRemaining -= xpForLevel(level);
    level++;
  }

  return {
    level,
    currentXP: xpRemaining,
    toNext: xpForLevel(level),
  };
}

// Streak milestones (Duolingo-inspired)
const STREAK_MILESTONES = [7, 14, 30, 60, 100, 365];
const MILESTONE_XP_REWARDS: Record<number, number> = {
  7: 500,
  14: 1000,
  30: 2500,
  60: 5000,
  100: 10000,
  365: 50000,
};

// Achievement definitions
const ACHIEVEMENT_DEFINITIONS: Omit<Achievement, 'unlockedAt' | 'progress'>[] = [
  // Streak achievements
  { id: 'streak_7', title: 'Week Warrior', description: '7-dagers streak', icon: 'flame', rarity: 'common', target: 7, xpReward: 200 },
  { id: 'streak_30', title: 'Monthly Master', description: '30-dagers streak', icon: 'crown', rarity: 'rare', target: 30, xpReward: 1000 },
  { id: 'streak_100', title: 'Century Club', description: '100-dagers streak', icon: 'trophy', rarity: 'legendary', target: 100, xpReward: 5000 },

  // Games played
  { id: 'games_10', title: 'Getting Started', description: 'Spill 10 spill', icon: 'play', rarity: 'common', target: 10, xpReward: 100 },
  { id: 'games_100', title: 'Dedicated Player', description: 'Spill 100 spill', icon: 'zap', rarity: 'rare', target: 100, xpReward: 500 },
  { id: 'games_1000', title: 'Game Legend', description: 'Spill 1000 spill', icon: 'star', rarity: 'legendary', target: 1000, xpReward: 5000 },

  // Score achievements
  { id: 'score_1000', title: 'Point Collector', description: 'Oppna 1000 poeng totalt', icon: 'award', rarity: 'common', target: 1000, xpReward: 150 },
  { id: 'score_10000', title: 'Score Hunter', description: 'Oppna 10,000 poeng totalt', icon: 'target', rarity: 'rare', target: 10000, xpReward: 750 },

  // Combo achievements
  { id: 'combo_5', title: 'Combo Starter', description: '5x combo', icon: 'trending-up', rarity: 'common', target: 5, xpReward: 100 },
  { id: 'combo_10', title: 'Combo King', description: '10x combo', icon: 'activity', rarity: 'rare', target: 10, xpReward: 500 },
  { id: 'combo_20', title: 'Unstoppable', description: '20x combo', icon: 'sun', rarity: 'epic', target: 20, xpReward: 2000 },

  // Perfect games
  { id: 'perfect_1', title: 'Flawless', description: 'Fullfart et perfekt spill', icon: 'check-circle', rarity: 'common', target: 1, xpReward: 200 },
  { id: 'perfect_10', title: 'Perfectionist', description: '10 perfekte spill', icon: 'award', rarity: 'epic', target: 10, xpReward: 1500 },

  // Level achievements
  { id: 'level_5', title: 'Rising Star', description: 'Na level 5', icon: 'arrow-up', rarity: 'common', target: 5, xpReward: 300 },
  { id: 'level_10', title: 'Pro Player', description: 'Na level 10', icon: 'shield', rarity: 'rare', target: 10, xpReward: 1000 },
  { id: 'level_25', title: 'Elite Gamer', description: 'Na level 25', icon: 'hexagon', rarity: 'epic', target: 25, xpReward: 3000 },
  { id: 'level_50', title: 'Grandmaster', description: 'Na level 50', icon: 'diamond', rarity: 'legendary', target: 50, xpReward: 10000 },
];

// Daily rewards cycle (7 days, then repeats with better rewards)
function generateDailyRewards(cycleNumber: number): DailyReward[] {
  const baseMultiplier = 1 + (cycleNumber * 0.5); // Rewards get better each cycle
  return [
    { day: 1, type: 'xp', amount: Math.floor(50 * baseMultiplier), claimed: false },
    { day: 2, type: 'xp', amount: Math.floor(75 * baseMultiplier), claimed: false },
    { day: 3, type: 'mystery', amount: Math.floor(100 * baseMultiplier), claimed: false },
    { day: 4, type: 'xp', amount: Math.floor(100 * baseMultiplier), claimed: false },
    { day: 5, type: 'freeze', amount: 1, claimed: false },
    { day: 6, type: 'xp', amount: Math.floor(150 * baseMultiplier), claimed: false },
    { day: 7, type: 'multiplier', amount: 2, claimed: false }, // 2x XP for next day
  ];
}

const STORAGE_KEY = '@gamification_state';

const defaultState: GamificationState = {
  streak: {
    current: 0,
    longest: 0,
    lastActiveDate: null,
    freezesAvailable: 1,
    freezeUsedToday: false,
    milestones: [],
  },
  xp: {
    total: 0,
    level: 1,
    currentLevelXP: 0,
    xpToNextLevel: XP_BASE,
    todayXP: 0,
    weeklyXP: 0,
  },
  achievements: ACHIEVEMENT_DEFINITIONS.map(a => ({ ...a, unlockedAt: null, progress: 0 })),
  dailyRewards: generateDailyRewards(0),
  dailyRewardDay: 1,
  combo: {
    current: 0,
    multiplier: 1,
    maxToday: 0,
    expiresAt: null,
  },
  totalGamesPlayed: 0,
  perfectGames: 0,
  lastSessionScore: 0,
};

interface GamificationProviderProps {
  children: ReactNode;
}

export function GamificationProvider({ children }: GamificationProviderProps) {
  const [state, setState] = useState<GamificationState>(defaultState);
  const [pendingRewards, setPendingRewards] = useState<PendingReward[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load state from storage
  useEffect(() => {
    loadState();
  }, []);

  const loadState = async () => {
    try {
      const saved = await AsyncStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as GamificationState;
        // Merge with defaults to handle new fields
        setState({
          ...defaultState,
          ...parsed,
          achievements: ACHIEVEMENT_DEFINITIONS.map(def => {
            const saved = parsed.achievements?.find(a => a.id === def.id);
            return saved ? { ...def, ...saved } : { ...def, unlockedAt: null, progress: 0 };
          }),
        });
      }
      setIsLoaded(true);
    } catch (error) {
      console.error('Failed to load gamification state:', error);
      setIsLoaded(true);
    }
  };

  // Debounced save to prevent excessive writes
  const debouncedSave = useMemo(
    () => debounce(async (stateToSave: GamificationState) => {
      try {
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
      } catch (error) {
        console.error('Failed to save gamification state:', error);
      }
    }, 500),
    []
  );

  const getToday = useCallback(() => new Date().toISOString().split('T')[0], []);

  const checkAndUpdateStreak = useCallback(() => {
    const today = getToday();

    setState(prev => {
      const lastActive = prev.streak.lastActiveDate;
      if (!lastActive) return prev;

      const lastDate = new Date(lastActive);
      const todayDate = new Date(today);
      const diffDays = Math.floor((todayDate.getTime() - lastDate.getTime()) / (1000 * 60 * 60 * 24));

      if (diffDays > 1) {
        // Streak broken (more than 1 day gap)
        if (!prev.streak.freezeUsedToday && prev.streak.freezesAvailable > 0 && diffDays === 2) {
          // Auto-use freeze if available and only missed 1 day
          return {
            ...prev,
            streak: {
              ...prev.streak,
              freezesAvailable: prev.streak.freezesAvailable - 1,
              freezeUsedToday: true,
            },
          };
        } else {
          // Reset streak
          return {
            ...prev,
            streak: {
              ...prev.streak,
              current: 0,
              freezeUsedToday: false,
            },
          };
        }
      }
      return prev;
    });
  }, [getToday]);

  // Save state on changes (debounced to prevent excessive writes)
  useEffect(() => {
    if (isLoaded) {
      debouncedSave(state);
    }
  }, [state, isLoaded, debouncedSave]);

  // Check streak on load
  useEffect(() => {
    if (isLoaded) {
      checkAndUpdateStreak();
    }
  }, [isLoaded, checkAndUpdateStreak]);

  const addPendingReward = useCallback((reward: PendingReward) => {
    setPendingRewards(prev => [...prev, reward]);
  }, []);

  const clearPendingReward = useCallback((id: string) => {
    setPendingRewards(prev => prev.filter(r => r.id !== id));
  }, []);

  const addXP = useCallback((amount: number, source: string) => {
    setState(prev => {
      const multiplier = prev.combo.multiplier;
      const totalAmount = Math.floor(amount * multiplier);
      const newTotal = prev.xp.total + totalAmount;
      const levelInfo = levelFromTotalXP(newTotal);
      const didLevelUp = levelInfo.level > prev.xp.level;

      // Check level achievements
      const updatedAchievements = prev.achievements.map(a => {
        if (a.id.startsWith('level_') && !a.unlockedAt) {
          const target = parseInt(a.id.split('_')[1]);
          if (levelInfo.level >= target) {
            addPendingReward({
              id: `achievement_${a.id}_${Date.now()}`,
              type: 'achievement',
              title: a.title,
              subtitle: a.description,
              value: a.xpReward,
              icon: a.icon,
              rarity: a.rarity,
            });
            return { ...a, unlockedAt: new Date().toISOString(), progress: target };
          }
        }
        return a;
      });

      if (didLevelUp) {
        addPendingReward({
          id: `level_up_${Date.now()}`,
          type: 'level_up',
          title: `Level ${levelInfo.level}!`,
          subtitle: 'Du har gatt opp et level',
          value: levelInfo.level,
        });
      }

      if (totalAmount > amount) {
        // Combo bonus applied
        addPendingReward({
          id: `xp_${Date.now()}`,
          type: 'xp',
          title: `+${totalAmount} XP`,
          subtitle: multiplier > 1 ? `${multiplier}x Combo bonus!` : source,
          value: totalAmount,
        });
      }

      return {
        ...prev,
        xp: {
          total: newTotal,
          level: levelInfo.level,
          currentLevelXP: levelInfo.currentXP,
          xpToNextLevel: levelInfo.toNext,
          todayXP: prev.xp.todayXP + totalAmount,
          weeklyXP: prev.xp.weeklyXP + totalAmount,
        },
        achievements: updatedAchievements,
      };
    });
  }, []);

  const recordGamePlayed = useCallback((score: number, isPerfect = false) => {
    const today = getToday();

    setState(prev => {
      const isNewDay = prev.streak.lastActiveDate !== today;
      let newStreak = prev.streak.current;
      let newMilestones = [...prev.streak.milestones];
      let freezeUsedToday = prev.streak.freezeUsedToday;

      if (isNewDay) {
        newStreak = prev.streak.current + 1;
        freezeUsedToday = false;

        // Check for milestones
        STREAK_MILESTONES.forEach(milestone => {
          if (newStreak === milestone && !newMilestones.includes(milestone)) {
            newMilestones.push(milestone);
            const reward = MILESTONE_XP_REWARDS[milestone] || 0;
            addPendingReward({
              id: `streak_${milestone}_${Date.now()}`,
              type: 'streak_milestone',
              title: `${milestone}-dagers streak!`,
              subtitle: `+${reward} XP bonus`,
              value: reward,
              icon: 'flame',
            });
            // XP added separately
            setTimeout(() => addXP(reward, 'Streak milestone'), 100);
          }
        });
      }

      // Update achievements
      const updatedAchievements = prev.achievements.map(a => {
        if (a.unlockedAt) return a;

        let newProgress = a.progress;

        // Streak achievements
        if (a.id.startsWith('streak_')) {
          newProgress = newStreak;
        }
        // Games played achievements
        else if (a.id.startsWith('games_')) {
          newProgress = prev.totalGamesPlayed + 1;
        }
        // Score achievements
        else if (a.id.startsWith('score_')) {
          newProgress = prev.lastSessionScore + score;
        }
        // Perfect game achievements
        else if (a.id.startsWith('perfect_') && isPerfect) {
          newProgress = prev.perfectGames + 1;
        }
        // Combo achievements - handled in addCombo
        else if (a.id.startsWith('combo_')) {
          newProgress = prev.combo.maxToday;
        }

        const justUnlocked = newProgress >= a.target && a.progress < a.target;

        if (justUnlocked) {
          addPendingReward({
            id: `achievement_${a.id}_${Date.now()}`,
            type: 'achievement',
            title: a.title,
            subtitle: a.description,
            value: a.xpReward,
            icon: a.icon,
            rarity: a.rarity,
          });
          setTimeout(() => addXP(a.xpReward, 'Achievement'), 200);
          return { ...a, progress: newProgress, unlockedAt: new Date().toISOString() };
        }

        return { ...a, progress: newProgress };
      });

      return {
        ...prev,
        streak: {
          ...prev.streak,
          current: newStreak,
          longest: Math.max(prev.streak.longest, newStreak),
          lastActiveDate: today,
          freezeUsedToday,
          milestones: newMilestones,
        },
        achievements: updatedAchievements,
        totalGamesPlayed: prev.totalGamesPlayed + 1,
        perfectGames: isPerfect ? prev.perfectGames + 1 : prev.perfectGames,
        lastSessionScore: prev.lastSessionScore + score,
      };
    });

    // Base XP for playing
    const baseXP = 25 + Math.floor(score / 10);
    addXP(baseXP, 'Spill fullfort');
  }, [addXP]);

  const addCombo = useCallback(() => {
    const now = Date.now();
    const COMBO_TIMEOUT = 5000; // 5 seconds to maintain combo

    setState(prev => {
      const newCombo = prev.combo.current + 1;
      const newMultiplier = 1 + Math.min(newCombo * 0.1, 2); // Max 3x multiplier
      const newMax = Math.max(prev.combo.maxToday, newCombo);

      // Check combo achievements
      const updatedAchievements = prev.achievements.map(a => {
        if (a.id.startsWith('combo_') && !a.unlockedAt) {
          const target = parseInt(a.id.split('_')[1]);
          if (newCombo >= target) {
            addPendingReward({
              id: `achievement_${a.id}_${Date.now()}`,
              type: 'achievement',
              title: a.title,
              subtitle: a.description,
              value: a.xpReward,
              icon: a.icon,
              rarity: a.rarity,
            });
            setTimeout(() => addXP(a.xpReward, 'Combo achievement'), 100);
            return { ...a, unlockedAt: new Date().toISOString(), progress: target };
          }
          return { ...a, progress: newCombo };
        }
        return a;
      });

      // Show combo popup at milestones
      if (newCombo === 5 || newCombo === 10 || newCombo === 15 || newCombo === 20) {
        addPendingReward({
          id: `combo_${newCombo}_${Date.now()}`,
          type: 'combo',
          title: `${newCombo}x COMBO!`,
          subtitle: `${newMultiplier.toFixed(1)}x XP multiplier`,
          value: newCombo,
        });
      }

      return {
        ...prev,
        combo: {
          current: newCombo,
          multiplier: newMultiplier,
          maxToday: newMax,
          expiresAt: now + COMBO_TIMEOUT,
        },
        achievements: updatedAchievements,
      };
    });
  }, [addXP]);

  const resetCombo = useCallback(() => {
    setState(prev => ({
      ...prev,
      combo: {
        ...prev.combo,
        current: 0,
        multiplier: 1,
        expiresAt: null,
      },
    }));
  }, []);

  const claimDailyReward = useCallback(async (): Promise<DailyReward | null> => {
    const today = getToday();

    // Check if already claimed today
    const currentReward = state.dailyRewards.find(r => r.day === state.dailyRewardDay);
    if (!currentReward || currentReward.claimed) return null;

    setState(prev => {
      const updatedRewards = prev.dailyRewards.map(r =>
        r.day === prev.dailyRewardDay ? { ...r, claimed: true } : r
      );

      // Move to next day, or reset cycle
      let nextDay = prev.dailyRewardDay + 1;
      let newRewards = updatedRewards;

      if (nextDay > 7) {
        // Complete cycle, generate new with better rewards
        const cycleNumber = Math.floor(prev.totalGamesPlayed / 50);
        newRewards = generateDailyRewards(cycleNumber);
        nextDay = 1;
      }

      // Handle reward
      if (currentReward.type === 'xp') {
        setTimeout(() => addXP(currentReward.amount, 'Daily reward'), 100);
      } else if (currentReward.type === 'freeze') {
        // Add freeze
        return {
          ...prev,
          streak: {
            ...prev.streak,
            freezesAvailable: prev.streak.freezesAvailable + currentReward.amount,
          },
          dailyRewards: newRewards,
          dailyRewardDay: nextDay,
        };
      } else if (currentReward.type === 'mystery') {
        // Random reward (variable reward = more dopamine!)
        const mysteryAmount = Math.floor(currentReward.amount * (0.5 + Math.random() * 1.5));
        setTimeout(() => addXP(mysteryAmount, 'Mystery box'), 100);
        currentReward.amount = mysteryAmount;
      }

      return {
        ...prev,
        dailyRewards: newRewards,
        dailyRewardDay: nextDay,
      };
    });

    addPendingReward({
      id: `daily_${Date.now()}`,
      type: 'daily',
      title: currentReward.type === 'mystery' ? 'Mystery Box!' : `Dag ${state.dailyRewardDay} belonning!`,
      subtitle: currentReward.type === 'xp' ? `+${currentReward.amount} XP` :
                currentReward.type === 'freeze' ? '+1 Streak Freeze' :
                currentReward.type === 'multiplier' ? '2x XP i morgen!' : 'Apner...',
      value: currentReward.amount,
      icon: currentReward.type === 'mystery' ? 'gift' : 'calendar',
    });

    return currentReward;
  }, [state.dailyRewardDay, state.dailyRewards, addXP]);

  const useStreakFreeze = useCallback((): boolean => {
    if (state.streak.freezesAvailable <= 0) return false;

    setState(prev => ({
      ...prev,
      streak: {
        ...prev.streak,
        freezesAvailable: prev.streak.freezesAvailable - 1,
        freezeUsedToday: true,
      },
    }));

    return true;
  }, [state.streak.freezesAvailable]);

  const getNextMilestone = useCallback((): number | null => {
    const currentStreak = state.streak.current;
    return STREAK_MILESTONES.find(m => m > currentStreak) || null;
  }, [state.streak.current]);

  // Memoized computed values
  const isStreakAtRisk = useMemo(
    () => state.streak.current > 0 && state.streak.lastActiveDate !== getToday(),
    [state.streak.current, state.streak.lastActiveDate]
  );

  const canClaimDailyReward = useMemo(
    () => !state.dailyRewards.find(r => r.day === state.dailyRewardDay)?.claimed,
    [state.dailyRewards, state.dailyRewardDay]
  );

  const streakMultiplier = useMemo(
    () => 1 + Math.min(state.streak.current * 0.02, 0.5),
    [state.streak.current]
  );

  const comboMultiplier = state.combo.multiplier;

  // Memoized context value to prevent unnecessary re-renders
  const value = useMemo<GamificationContextValue>(() => ({
    ...state,
    recordGamePlayed,
    claimDailyReward,
    useStreakFreeze,
    getNextMilestone,
    addCombo,
    resetCombo,
    isStreakAtRisk,
    canClaimDailyReward,
    streakMultiplier,
    comboMultiplier,
    pendingRewards,
    clearPendingReward,
  }), [
    state,
    recordGamePlayed,
    claimDailyReward,
    useStreakFreeze,
    getNextMilestone,
    addCombo,
    resetCombo,
    isStreakAtRisk,
    canClaimDailyReward,
    streakMultiplier,
    comboMultiplier,
    pendingRewards,
    clearPendingReward,
  ]);

  return (
    <GamificationContext.Provider value={value}>
      {children}
    </GamificationContext.Provider>
  );
}

export function useGamification() {
  const context = useContext(GamificationContext);
  if (context === undefined) {
    throw new Error('useGamification must be used within a GamificationProvider');
  }
  return context;
}
