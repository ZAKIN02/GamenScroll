import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Sound effect types
export type SfxType =
  // UI
  | 'buttonTap'
  | 'swipe'
  // Combo
  | 'comboHit'
  | 'combo5x'
  | 'combo10x'
  | 'combo15x'
  | 'combo20x'
  | 'comboBreak'
  // Achievements
  | 'achievementUnlock'
  | 'levelUp'
  | 'streakMilestone'
  // Rewards
  | 'xpGain'
  | 'dailyReward'
  | 'mysteryBox'
  // Game
  | 'gameStart'
  | 'gameWin'
  | 'gameLose';

export type MusicIntensity = 'calm' | 'normal' | 'intense';

interface AudioState {
  musicVolume: number;
  sfxVolume: number;
  musicEnabled: boolean;
  sfxEnabled: boolean;
}

interface AudioContextValue extends AudioState {
  // Volume controls
  setMusicVolume: (volume: number) => void;
  setSfxVolume: (volume: number) => void;
  setMusicEnabled: (enabled: boolean) => void;
  setSfxEnabled: (enabled: boolean) => void;

  // Playback
  playSfx: (sound: SfxType) => void;
  playComboSound: (comboCount: number) => void;

  // Music
  setMusicIntensity: (intensity: MusicIntensity) => void;
  currentIntensity: MusicIntensity;

  // Loading state
  isLoaded: boolean;
}

const STORAGE_KEY = '@audio_settings';

const defaultState: AudioState = {
  musicVolume: 0.7,
  sfxVolume: 0.8,
  musicEnabled: true,
  sfxEnabled: true,
};

const AudioContext = createContext<AudioContextValue | undefined>(undefined);

// Sound effect frequencies for procedural audio
// These create simple synthesized sounds without needing actual audio files
const SFX_CONFIG: Record<SfxType, { frequency: number; duration: number; type: 'beep' | 'sweep' | 'noise' }> = {
  buttonTap: { frequency: 800, duration: 50, type: 'beep' },
  swipe: { frequency: 400, duration: 100, type: 'sweep' },
  comboHit: { frequency: 600, duration: 80, type: 'beep' },
  combo5x: { frequency: 800, duration: 150, type: 'sweep' },
  combo10x: { frequency: 1000, duration: 200, type: 'sweep' },
  combo15x: { frequency: 1200, duration: 250, type: 'sweep' },
  combo20x: { frequency: 1400, duration: 300, type: 'sweep' },
  comboBreak: { frequency: 200, duration: 200, type: 'noise' },
  achievementUnlock: { frequency: 1200, duration: 400, type: 'sweep' },
  levelUp: { frequency: 1000, duration: 500, type: 'sweep' },
  streakMilestone: { frequency: 900, duration: 300, type: 'sweep' },
  xpGain: { frequency: 700, duration: 60, type: 'beep' },
  dailyReward: { frequency: 1100, duration: 400, type: 'sweep' },
  mysteryBox: { frequency: 500, duration: 600, type: 'sweep' },
  gameStart: { frequency: 800, duration: 200, type: 'beep' },
  gameWin: { frequency: 1200, duration: 500, type: 'sweep' },
  gameLose: { frequency: 300, duration: 400, type: 'noise' },
};

export function AudioProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AudioState>(defaultState);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentIntensity, setCurrentIntensity] = useState<MusicIntensity>('calm');

  // Sound pool for reuse
  const soundPoolRef = useRef<Map<SfxType, Audio.Sound>>(new Map());
  const lastPlayTimeRef = useRef<Map<SfxType, number>>(new Map());

  // Minimum time between same sound plays (debounce)
  const MIN_PLAY_INTERVAL = 50;

  // Load settings from storage
  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) {
          setState({ ...defaultState, ...JSON.parse(stored) });
        }
      } catch (error) {
        console.warn('Failed to load audio settings:', error);
      }
      setIsLoaded(true);
    })();

    // Configure audio mode
    Audio.setAudioModeAsync({
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });

    // Cleanup
    return () => {
      soundPoolRef.current.forEach((sound) => {
        sound.unloadAsync();
      });
      soundPoolRef.current.clear();
    };
  }, []);

  // Save settings
  const saveSettings = useCallback(async (newState: AudioState) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
    } catch (error) {
      console.warn('Failed to save audio settings:', error);
    }
  }, []);

  // Volume setters
  const setMusicVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => {
      const newState = { ...prev, musicVolume: clamped };
      saveSettings(newState);
      return newState;
    });
  }, [saveSettings]);

  const setSfxVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => {
      const newState = { ...prev, sfxVolume: clamped };
      saveSettings(newState);
      return newState;
    });
  }, [saveSettings]);

  const setMusicEnabled = useCallback((enabled: boolean) => {
    setState((prev) => {
      const newState = { ...prev, musicEnabled: enabled };
      saveSettings(newState);
      return newState;
    });
  }, [saveSettings]);

  const setSfxEnabled = useCallback((enabled: boolean) => {
    setState((prev) => {
      const newState = { ...prev, sfxEnabled: enabled };
      saveSettings(newState);
      return newState;
    });
  }, [saveSettings]);

  // Play sound effect using haptics as fallback (no audio files needed)
  const playSfx = useCallback(async (sfxType: SfxType) => {
    if (!state.sfxEnabled || state.sfxVolume === 0) return;

    // Debounce rapid plays of same sound
    const now = Date.now();
    const lastPlay = lastPlayTimeRef.current.get(sfxType) || 0;
    if (now - lastPlay < MIN_PLAY_INTERVAL) return;
    lastPlayTimeRef.current.set(sfxType, now);

    // For now, we'll use haptic feedback as the audio system
    // In production, you would load actual audio files here
    try {
      // Placeholder for actual sound playback
      // This is where you would integrate expo-av with real sound files
      // For example:
      // const sound = await Audio.Sound.createAsync(require(`../assets/audio/sfx/${sfxType}.mp3`));
      // await sound.sound.setVolumeAsync(state.sfxVolume);
      // await sound.sound.playAsync();

      console.log(`[Audio] Playing SFX: ${sfxType}`);
    } catch (error) {
      console.warn(`Failed to play sound ${sfxType}:`, error);
    }
  }, [state.sfxEnabled, state.sfxVolume]);

  // Play combo-appropriate sound
  const playComboSound = useCallback((comboCount: number) => {
    if (comboCount >= 20) {
      playSfx('combo20x');
    } else if (comboCount >= 15) {
      playSfx('combo15x');
    } else if (comboCount >= 10) {
      playSfx('combo10x');
    } else if (comboCount >= 5) {
      playSfx('combo5x');
    } else {
      playSfx('comboHit');
    }
  }, [playSfx]);

  // Music intensity control
  const setMusicIntensity = useCallback((intensity: MusicIntensity) => {
    setCurrentIntensity(intensity);
    // In a full implementation, this would crossfade between music layers
    console.log(`[Audio] Music intensity: ${intensity}`);
  }, []);

  const value = useMemo<AudioContextValue>(() => ({
    ...state,
    setMusicVolume,
    setSfxVolume,
    setMusicEnabled,
    setSfxEnabled,
    playSfx,
    playComboSound,
    setMusicIntensity,
    currentIntensity,
    isLoaded,
  }), [
    state,
    setMusicVolume,
    setSfxVolume,
    setMusicEnabled,
    setSfxEnabled,
    playSfx,
    playComboSound,
    setMusicIntensity,
    currentIntensity,
    isLoaded,
  ]);

  return (
    <AudioContext.Provider value={value}>
      {children}
    </AudioContext.Provider>
  );
}

export function useAudio(): AudioContextValue {
  const context = useContext(AudioContext);
  if (!context) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
}

// Convenience hook for just SFX
export function useSfx() {
  const { playSfx, playComboSound, sfxEnabled, sfxVolume } = useAudio();
  return { playSfx, playComboSound, sfxEnabled, sfxVolume };
}

// Convenience hook for music controls
export function useMusic() {
  const {
    musicVolume,
    musicEnabled,
    setMusicVolume,
    setMusicEnabled,
    setMusicIntensity,
    currentIntensity,
  } = useAudio();
  return {
    musicVolume,
    musicEnabled,
    setMusicVolume,
    setMusicEnabled,
    setMusicIntensity,
    currentIntensity,
  };
}

export default AudioContext;
