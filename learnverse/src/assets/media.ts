import { ROBOT_IMAGES, RIME_AUDIO, SCENE_IMAGES, WORD_IMAGES } from './gameMedia';

export type RobotPose = 'idle' | 'glitch' | 'fixed' | 'celebrate';

/** Picture for a Grade 2 CVC word, or undefined while the art is missing. */
export function wordImage(word: string) {
  return WORD_IMAGES[word.toLowerCase()];
}

/** Picture for a Grade 3 scene path such as `images/g3/scene_kids_park.png`. */
export function sceneImage(path: string | null | undefined) {
  if (!path) return undefined;
  const key = path.split('/').pop()?.replace(/\.png$/i, '').replace(/^scene_/, '') ?? '';
  return key ? SCENE_IMAGES[key] : undefined;
}

export function robotImage(pose: RobotPose) {
  return ROBOT_IMAGES[pose];
}

/** Bundled rime clip for `-at`, or undefined so the caller can fall back to TTS. */
export function rimeClip(rime: string) {
  const key = rime.replace(/^-/, '').replace(/-/g, '');
  return key ? RIME_AUDIO[key] : undefined;
}
