type Listener = (enabled: boolean) => void;

let settingsPreference = false;
const listeners = new Set<Listener>();

export function getSettingsReduceMotion(): boolean {
  return settingsPreference;
}

export function setSettingsReduceMotion(enabled: boolean): void {
  if (settingsPreference === enabled) return;
  settingsPreference = enabled;
  listeners.forEach((listener) => listener(enabled));
}

export function subscribeReduceMotionPreference(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
