/**
 * Audio System Exports
 *
 * GameFeed Audio System includes:
 * - Sound effects (SFX) for UI, combos, achievements, rewards
 * - Adaptive music with layered tracks
 * - Volume controls and persistence
 */

export {
  SFX_PATHS,
  SFX_CATEGORIES,
  SFX_VOLUME_MULTIPLIERS,
  SFX_PRIORITY,
  MUSIC_LAYERS,
  MUSIC_INTENSITY_CONFIG,
  PROCEDURAL_SOUND_HINTS,
} from './sounds';

export { adaptiveMusicPlayer } from './AdaptiveMusicPlayer';
export type { default as AdaptiveMusicPlayer } from './AdaptiveMusicPlayer';
