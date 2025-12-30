/**
 * Adaptive Music Player
 *
 * Manages layered music tracks that respond to gameplay intensity.
 * Layers fade in/out based on the current intensity level.
 *
 * Intensity Levels:
 * - calm: Just base ambient layer
 * - normal: Base + drums
 * - intense: All layers (base, drums, bass, lead)
 */

import { Audio, AVPlaybackStatus } from 'expo-av';
import { MusicIntensity } from '../context/AudioContext';
import { MUSIC_LAYERS, MUSIC_INTENSITY_CONFIG } from './sounds';

type LayerName = keyof typeof MUSIC_LAYERS;

interface MusicLayer {
  name: LayerName;
  sound: Audio.Sound | null;
  targetVolume: number;
  currentVolume: number;
  isLoaded: boolean;
}

class AdaptiveMusicPlayer {
  private layers: Map<LayerName, MusicLayer> = new Map();
  private masterVolume: number = 0.7;
  private currentIntensity: MusicIntensity = 'calm';
  private isPlaying: boolean = false;
  private fadeInterval: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // Initialize layer objects
    const layerNames: LayerName[] = ['base', 'drums', 'bass', 'lead'];
    layerNames.forEach((name) => {
      this.layers.set(name, {
        name,
        sound: null,
        targetVolume: 0,
        currentVolume: 0,
        isLoaded: false,
      });
    });
  }

  /**
   * Load all music layers
   * Call this once during app initialization
   */
  async loadLayers(): Promise<void> {
    const loadPromises: Promise<void>[] = [];

    for (const [name, layer] of this.layers) {
      const source = MUSIC_LAYERS[name];
      if (!source) {
        console.log(`[AdaptiveMusic] No source for layer: ${name}`);
        continue;
      }

      const promise = (async () => {
        try {
          const { sound } = await Audio.Sound.createAsync(source, {
            isLooping: true,
            volume: 0,
            shouldPlay: false,
          });

          layer.sound = sound;
          layer.isLoaded = true;
          console.log(`[AdaptiveMusic] Loaded layer: ${name}`);
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to load layer ${name}:`, error);
        }
      })();

      loadPromises.push(promise);
    }

    await Promise.all(loadPromises);
  }

  /**
   * Start playing music
   */
  async play(): Promise<void> {
    if (this.isPlaying) return;

    this.isPlaying = true;
    this.setIntensity(this.currentIntensity);

    // Start all loaded layers (volumes control which are audible)
    for (const [_, layer] of this.layers) {
      if (layer.sound && layer.isLoaded) {
        try {
          await layer.sound.playAsync();
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to play layer:`, error);
        }
      }
    }

    // Start fade loop
    this.startFadeLoop();
  }

  /**
   * Stop all music
   */
  async stop(): Promise<void> {
    this.isPlaying = false;
    this.stopFadeLoop();

    for (const [_, layer] of this.layers) {
      if (layer.sound) {
        try {
          await layer.sound.stopAsync();
          await layer.sound.setPositionAsync(0);
          layer.currentVolume = 0;
          layer.targetVolume = 0;
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to stop layer:`, error);
        }
      }
    }
  }

  /**
   * Pause all music
   */
  async pause(): Promise<void> {
    this.stopFadeLoop();

    for (const [_, layer] of this.layers) {
      if (layer.sound) {
        try {
          await layer.sound.pauseAsync();
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to pause layer:`, error);
        }
      }
    }
  }

  /**
   * Resume music
   */
  async resume(): Promise<void> {
    if (!this.isPlaying) return;

    for (const [_, layer] of this.layers) {
      if (layer.sound && layer.targetVolume > 0) {
        try {
          await layer.sound.playAsync();
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to resume layer:`, error);
        }
      }
    }

    this.startFadeLoop();
  }

  /**
   * Set master volume (0-1)
   */
  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    this.updateTargetVolumes();
  }

  /**
   * Set music intensity level
   * This triggers layer crossfading
   */
  setIntensity(intensity: MusicIntensity): void {
    this.currentIntensity = intensity;
    this.updateTargetVolumes();
    console.log(`[AdaptiveMusic] Intensity set to: ${intensity}`);
  }

  /**
   * Update target volumes based on current intensity
   */
  private updateTargetVolumes(): void {
    const config = MUSIC_INTENSITY_CONFIG[this.currentIntensity];
    const activeLayers = config.layers as LayerName[];

    for (const [name, layer] of this.layers) {
      if (activeLayers.includes(name)) {
        // Layer should be audible
        layer.targetVolume = this.masterVolume;
      } else {
        // Layer should be silent
        layer.targetVolume = 0;
      }
    }
  }

  /**
   * Start the fade loop that smoothly transitions volumes
   */
  private startFadeLoop(): void {
    if (this.fadeInterval) return;

    const FADE_STEP = 0.02; // Volume change per tick
    const FADE_INTERVAL = 50; // ms between ticks

    this.fadeInterval = setInterval(() => {
      for (const [_, layer] of this.layers) {
        if (!layer.sound || !layer.isLoaded) continue;

        const diff = layer.targetVolume - layer.currentVolume;
        if (Math.abs(diff) < FADE_STEP) {
          // Close enough, snap to target
          if (layer.currentVolume !== layer.targetVolume) {
            layer.currentVolume = layer.targetVolume;
            layer.sound.setVolumeAsync(layer.currentVolume);
          }
        } else {
          // Fade toward target
          layer.currentVolume += diff > 0 ? FADE_STEP : -FADE_STEP;
          layer.sound.setVolumeAsync(layer.currentVolume);
        }
      }
    }, FADE_INTERVAL);
  }

  /**
   * Stop the fade loop
   */
  private stopFadeLoop(): void {
    if (this.fadeInterval) {
      clearInterval(this.fadeInterval);
      this.fadeInterval = null;
    }
  }

  /**
   * Unload all layers and cleanup
   */
  async unload(): Promise<void> {
    this.stopFadeLoop();

    for (const [_, layer] of this.layers) {
      if (layer.sound) {
        try {
          await layer.sound.unloadAsync();
          layer.sound = null;
          layer.isLoaded = false;
        } catch (error) {
          console.warn(`[AdaptiveMusic] Failed to unload layer:`, error);
        }
      }
    }
  }

  /**
   * Get current intensity level
   */
  getIntensity(): MusicIntensity {
    return this.currentIntensity;
  }

  /**
   * Check if music is currently playing
   */
  getIsPlaying(): boolean {
    return this.isPlaying;
  }

  /**
   * Sync intensity to combo count
   * Convenience method to automatically set intensity based on gameplay
   */
  syncToCombo(comboCount: number): void {
    if (comboCount >= 10) {
      this.setIntensity('intense');
    } else if (comboCount >= 1) {
      this.setIntensity('normal');
    } else {
      this.setIntensity('calm');
    }
  }
}

// Singleton instance
export const adaptiveMusicPlayer = new AdaptiveMusicPlayer();

export default AdaptiveMusicPlayer;
