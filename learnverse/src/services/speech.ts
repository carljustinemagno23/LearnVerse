import * as Speech from 'expo-speech';
import { getPlayer, getSettings } from '../db/repositories';

let narrationRequest = 0;
let narrationSpeaking = false;
const narrationListeners = new Set<(speaking: boolean) => void>();

function publishNarrationState(speaking: boolean) {
  narrationSpeaking = speaking;
  narrationListeners.forEach((listener) => listener(speaking));
}

export function subscribeNarrationState(listener: (speaking: boolean) => void): () => void {
  narrationListeners.add(listener);
  listener(narrationSpeaking);
  return () => narrationListeners.delete(listener);
}

export async function stopNarrator(): Promise<void> {
  narrationRequest += 1;
  publishNarrationState(false);
  try {
    await Speech.stop();
  } catch (error) {
    console.warn('Unable to stop narration:', error);
  }
}

export async function speakTeacher(text: string, options?: { pitch?: number; rate?: number }) {
  const request = ++narrationRequest;
  try {
    const settings = await getSettings();
    if (request !== narrationRequest || !settings.voice_enabled) return;

    await Speech.stop();
    if (request !== narrationRequest) return;
    Speech.speak(text, {
      language: 'en-US',
      pitch: options?.pitch ?? 1.15,
      rate: options?.rate ?? 0.94,
      volume: settings.voice_volume,
      onStart: () => { if (request === narrationRequest) publishNarrationState(true); },
      onDone: () => { if (request === narrationRequest) publishNarrationState(false); },
      onStopped: () => { if (request === narrationRequest) publishNarrationState(false); },
      onError: () => { if (request === narrationRequest) publishNarrationState(false); },
    });
  } catch (error) {
    console.warn('Speech error:', error);
  }
}

export async function greetHome(isReturn = false) {
  const player = await getPlayer();
  const name = player?.nickname || 'friend';
  const returnGreetings = [
    `Welcome back, ${name}! Press Play whenever you are ready for another adventure.`,
    `Great practice, ${name}! Press Play to choose your next game.`,
    `Hi again, ${name}! Press Play and keep learning at your own pace.`,
  ];

  const initialGreetings = [
    `Hello, ${name}! Welcome to LearnVerse. Press Play to choose a game and begin!`,
    `Welcome, ${name}! Press Play to start a fun word or puzzle game.`,
  ];

  const pool = isReturn ? returnGreetings : initialGreetings;
  const phrase = pool[Math.floor(Math.random() * pool.length)];
  await speakTeacher(phrase, { pitch: 1.18, rate: 0.96 });
}

export async function speakGameInstruction(instruction: string) {
  await speakTeacher(instruction, { pitch: 1.15, rate: 0.94 });
}

export async function speakStreakMilestone() {
  const phrases = [
    'Incredible! Five correct answers in a row! Your next questions may be a little harder, and you earned three points!',
    'Superstar! Five in a row earns three points, and your next question may be a little trickier!',
  ];
  const phrase = phrases[Math.floor(Math.random() * phrases.length)];
  await speakTeacher(phrase, { pitch: 1.25, rate: 0.98 });
}

export async function speakMistakeEncouragement() {
  const phrases = [
    'Almost there! Keep trying!',
    'That was tricky! Let us try another one!',
    'Do not worry! You can do it!',
  ];
  const phrase = phrases[Math.floor(Math.random() * phrases.length)];
  await speakTeacher(phrase, { pitch: 1.08, rate: 0.92 });
}
