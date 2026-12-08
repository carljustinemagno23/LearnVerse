import { Audio } from 'expo-av';
import { getSettings } from '../db/repositories';

const correctSound = require('../../assets/audio/correct.wav');
const wrongSound = require('../../assets/audio/wrong.wav');
const streakSound = require('../../assets/audio/streak.wav');
const musicTrack = require('../../assets/audio/music.wav');

let backgroundSound: Audio.Sound | null = null;
const activeEffects = new Set<Audio.Sound>();
let effectGeneration = 0;

export async function initAudioMode(): Promise<void> {
  try {
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: true,
      staysActiveInBackground: false,
      shouldDuckAndroid: true,
    });
  } catch (error) {
    console.warn('Audio setup error:', error);
  }
}

type VolumeKey = 'music' | 'sfx' | 'voice';

async function playEffect(source: number, scale = 1, volumeKey: VolumeKey = 'sfx'): Promise<void> {
  const generation = effectGeneration;
  const settings = await getSettings();
  const baseVolume = volumeKey === 'music'
    ? settings.music_volume
    : volumeKey === 'voice'
      ? settings.voice_volume
      : settings.sfx_volume;
  if (baseVolume <= 0.01) return;

  const { sound } = await Audio.Sound.createAsync(source, {
    shouldPlay: true,
    volume: Math.max(0, Math.min(1, baseVolume * scale)),
  });
  if (generation !== effectGeneration) {
    await sound.unloadAsync();
    return;
  }
  activeEffects.add(sound);
  sound.setOnPlaybackStatusUpdate((status) => {
    if (status.isLoaded && status.didJustFinish) {
      activeEffects.delete(sound);
      void sound.unloadAsync().catch((error: unknown) => {
        console.warn('Unable to unload finished sound effect:', error);
      });
    }
  });
}

export async function playUiClick(): Promise<void> {
  try {
    const settings = await getSettings();
    if (settings.music_volume <= 0.01) return;
    await playEffect(correctSound, 0.25, 'music');
  } catch (error) {
    console.warn('Interface click sound failed:', error);
  }
}

export async function stopActiveSoundEffects(): Promise<void> {
  effectGeneration += 1;
  const sounds = Array.from(activeEffects);
  activeEffects.clear();
  await Promise.all(sounds.map(async (sound) => {
    try {
      await sound.stopAsync();
    } catch (error) {
      console.warn('Unable to stop game sound effect:', error);
    }
    try {
      await sound.unloadAsync();
    } catch (error) {
      console.warn('Unable to unload game sound effect:', error);
    }
  }));
}

export async function playCorrectSound(): Promise<void> {
  try {
    await playEffect(correctSound);
  } catch (error) {
    console.warn('Correct-answer sound failed:', error);
  }
}

export async function playWrongSound(): Promise<void> {
  try {
    await playEffect(wrongSound, 0.8);
  } catch (error) {
    console.warn('Incorrect-answer sound failed:', error);
  }
}

/** Plays a bundled voice clip (for example a rime recording). */
export async function playVoiceClip(source: number): Promise<void> {
  try {
    const settings = await getSettings();
    if (!settings.voice_enabled) return;
    await playEffect(source, 1, 'voice');
  } catch (error) {
    console.warn('Voice clip failed:', error);
  }
}

export async function playStreakMilestoneSound(): Promise<void> {
  try {
    await playEffect(streakSound);
  } catch (error) {
    console.warn('Streak sound failed:', error);
  }
}

export async function startBackgroundMusic(): Promise<void> {
  try {
    const settings = await getSettings();
    if (settings.music_volume <= 0.01) {
      await stopBackgroundMusic();
      return;
    }

    if (backgroundSound) {
      const status = await backgroundSound.getStatusAsync();
      if (status.isLoaded) {
        await backgroundSound.setVolumeAsync(settings.music_volume);
        if (!status.isPlaying) await backgroundSound.playAsync();
        return;
      }
      backgroundSound = null;
    }

    const { sound } = await Audio.Sound.createAsync(musicTrack, {
      isLooping: true,
      shouldPlay: true,
      volume: settings.music_volume,
    });
    backgroundSound = sound;
  } catch (error) {
    console.warn('Background music could not start:', error);
  }
}

export async function stopBackgroundMusic(): Promise<void> {
  const sound = backgroundSound;
  backgroundSound = null;
  if (!sound) return;

  try {
    await sound.stopAsync();
    await sound.unloadAsync();
  } catch (error) {
    console.warn('Background music could not stop cleanly:', error);
  }
}
