/**
 * Sound Effects Library for GameFeed
 *
 * This file defines all sound effects used in the app.
 * Audio files should be placed in /assets/audio/sfx/
 *
 * To add actual sounds:
 * 1. Place .mp3 or .wav files in /assets/audio/sfx/
 * 2. Update the requires below to point to actual files
 * 3. The AudioContext will automatically load and play them
 */

import { SfxType } from '../context/AudioContext';

// Placeholder structure - replace with actual requires when audio files are added
// Example: buttonTap: require('../../assets/audio/sfx/button-tap.mp3'),

export const SFX_PATHS: Record<SfxType, string | null> = {
  // UI Sounds
  buttonTap: null, // Short click/tap sound
  swipe: null, // Whoosh sound for swiping

  // Combo Sounds (increasingly epic)
  comboHit: null, // Quick positive blip
  combo5x: null, // Short fanfare
  combo10x: null, // Medium fanfare with more layers
  combo15x: null, // Epic fanfare
  combo20x: null, // Maximum epic sound

  // Negative
  comboBreak: null, // Glass shatter / negative sound

  // Achievement Sounds
  achievementUnlock: null, // Victory jingle
  levelUp: null, // Level up fanfare
  streakMilestone: null, // Fire/streak sound

  // Reward Sounds
  xpGain: null, // Quick coin/XP pickup
  dailyReward: null, // Treasure chest opening
  mysteryBox: null, // Mystery reveal sound

  // Game State
  gameStart: null, // Ready, set, go!
  gameWin: null, // Victory fanfare
  gameLose: null, // Game over sound
};

// Sound categories for volume mixing
export const SFX_CATEGORIES = {
  ui: ['buttonTap', 'swipe'] as SfxType[],
  combo: ['comboHit', 'combo5x', 'combo10x', 'combo15x', 'combo20x', 'comboBreak'] as SfxType[],
  achievement: ['achievementUnlock', 'levelUp', 'streakMilestone'] as SfxType[],
  reward: ['xpGain', 'dailyReward', 'mysteryBox'] as SfxType[],
  game: ['gameStart', 'gameWin', 'gameLose'] as SfxType[],
};

// Volume adjustments per sound (relative to master SFX volume)
export const SFX_VOLUME_MULTIPLIERS: Partial<Record<SfxType, number>> = {
  buttonTap: 0.6, // Quieter UI sounds
  swipe: 0.5,
  comboHit: 0.7,
  combo5x: 0.8,
  combo10x: 0.9,
  combo15x: 1.0,
  combo20x: 1.0, // Full volume for max combo
  comboBreak: 0.8,
  achievementUnlock: 1.0,
  levelUp: 1.0,
  xpGain: 0.5, // Quiet since it plays frequently
};

// Priority for sounds (higher = interrupt lower priority sounds)
export const SFX_PRIORITY: Partial<Record<SfxType, number>> = {
  buttonTap: 1,
  swipe: 1,
  comboHit: 2,
  combo5x: 3,
  combo10x: 4,
  combo15x: 5,
  combo20x: 6,
  comboBreak: 5,
  achievementUnlock: 7,
  levelUp: 8,
  gameWin: 9,
  gameLose: 8,
};

/**
 * Music Tracks for Adaptive Music System
 *
 * The adaptive music system uses layered tracks that can be
 * mixed together based on gameplay intensity.
 */

export const MUSIC_LAYERS = {
  // Base ambient layer - always playing when music is enabled
  base: null, // require('../../assets/audio/music/base-layer.mp3'),

  // Drums layer - activates when combo > 0
  drums: null, // require('../../assets/audio/music/drums-layer.mp3'),

  // Bass layer - activates when combo > 5
  bass: null, // require('../../assets/audio/music/bass-layer.mp3'),

  // Lead layer - activates when combo > 10 or during intense moments
  lead: null, // require('../../assets/audio/music/lead-layer.mp3'),
};

// Intensity level configurations
export const MUSIC_INTENSITY_CONFIG = {
  calm: {
    layers: ['base'],
    crossfadeDuration: 2000,
  },
  normal: {
    layers: ['base', 'drums'],
    crossfadeDuration: 1000,
  },
  intense: {
    layers: ['base', 'drums', 'bass', 'lead'],
    crossfadeDuration: 500,
  },
};

/**
 * Placeholder sound generation
 *
 * Until actual sound files are added, you can use these
 * frequency/duration hints to generate procedural sounds
 * or integrate with a sound synthesis library.
 */
export const PROCEDURAL_SOUND_HINTS = {
  buttonTap: { frequency: 800, duration: 50, waveform: 'sine' },
  swipe: { frequency: 400, duration: 100, waveform: 'sawtooth', sweep: 'down' },
  comboHit: { frequency: 600, duration: 80, waveform: 'square' },
  combo5x: { frequencies: [600, 800, 1000], duration: 150, waveform: 'sine' },
  combo10x: { frequencies: [700, 900, 1100, 1300], duration: 200, waveform: 'sine' },
  combo15x: { frequencies: [800, 1000, 1200, 1400, 1600], duration: 250, waveform: 'sine' },
  combo20x: { frequencies: [900, 1100, 1300, 1500, 1700, 1900], duration: 300, waveform: 'sine' },
  comboBreak: { frequency: 200, duration: 200, waveform: 'noise' },
  achievementUnlock: { frequencies: [800, 1000, 1200], duration: 400, waveform: 'triangle' },
  levelUp: { frequencies: [600, 800, 1000, 1200], duration: 500, waveform: 'sine', arpeggio: true },
  xpGain: { frequency: 1000, duration: 60, waveform: 'sine' },
  gameWin: { frequencies: [800, 1000, 1200, 1500], duration: 600, waveform: 'sine', arpeggio: true },
  gameLose: { frequency: 300, duration: 400, waveform: 'sawtooth', sweep: 'down' },
};
