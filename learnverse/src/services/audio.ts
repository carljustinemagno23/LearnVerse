import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { getSettings } from '../db/repositories';

const correctSound = require('../../assets/audio/correct.wav');
const wrongSound = require('../../assets/audio/wrong.wav');
const streakSound = require('../../assets/audio/streak.wav');
const musicTrack = require('../../assets/audio/music.wav');

let backgroundPlayer: AudioPlayer | null = null;
const activeEffects = new Set<AudioPlayer>();
let effectGeneration = 0;

export async function initAudioMode(): Promise<void> {
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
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

  const player = createAudioPlayer(source, { downloadFirst: true });
  player.volume = Math.max(0, Math.min(1, baseVolume * scale));
  if (generation !== effectGeneration) {
    player.remove();
    return;
  }

  activeEffects.add(player);
  const subscription = player.addListener('playbackStatusUpdate', (status) => {
    if (!status.didJustFinish) return;
    subscription.remove();
    activeEffects.delete(player);
    try {
      player.remove();
    } catch (error) {
      console.warn('Unable to release finished sound effect:', error);
    }
  });
  player.play();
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
  const players = Array.from(activeEffects);
  activeEffects.clear();
  for (const player of players) {
    try {
      player.pause();
    } catch (error) {
      console.warn('Unable to stop game sound effect:', error);
    }
    try {
      player.remove();
    } catch (error) {
      console.warn('Unable to release game sound effect:', error);
    }
  }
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

    if (backgroundPlayer) {
      backgroundPlayer.volume = settings.music_volume;
      if (!backgroundPlayer.playing) backgroundPlayer.play();
      return;
    }

    const player = createAudioPlayer(musicTrack, { downloadFirst: true });
    player.loop = true;
    player.volume = settings.music_volume;
    backgroundPlayer = player;
    player.play();
  } catch (error) {
    console.warn('Background music could not start:', error);
  }
}

export async function stopBackgroundMusic(): Promise<void> {
  const player = backgroundPlayer;
  backgroundPlayer = null;
  if (!player) return;

  try {
    player.pause();
    player.remove();
  } catch (error) {
    console.warn('Background music could not stop cleanly:', error);
  }
}
