type Listener = (enabled: boolean) => void;

/** The glove overlay is on by default; Settings can turn it off. */
let settingsPreference = true;
const listeners = new Set<Listener>();

export function getSettingsShowGlove(): boolean {
  return settingsPreference;
}

export function setSettingsShowGlove(enabled: boolean): void {
  if (settingsPreference === enabled) return;
  settingsPreference = enabled;
  listeners.forEach((listener) => listener(enabled));
}

export function subscribeGlovePreference(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
