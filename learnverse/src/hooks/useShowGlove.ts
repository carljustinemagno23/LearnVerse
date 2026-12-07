import { useEffect, useState } from 'react';
import { getSettings } from '../db/repositories/settingsRepository';
import {
  getSettingsShowGlove,
  setSettingsShowGlove,
  subscribeGlovePreference,
} from '../services/glovePreference';

/** Mirrors `settings.show_glove` so the app-root glove can react without a reload. */
export function useShowGlove(): boolean {
  const [showGlove, setShowGlove] = useState(getSettingsShowGlove);

  useEffect(() => {
    const subscription = subscribeGlovePreference(setShowGlove);
    void getSettings()
      .then((settings) => {
        setSettingsShowGlove(settings.show_glove === 1);
      })
      .catch(() => undefined);
    return subscription;
  }, []);

  return showGlove;
}
