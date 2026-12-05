import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { getSettings } from '../db/repositories/settingsRepository';
import {
  getSettingsReduceMotion,
  setSettingsReduceMotion,
  subscribeReduceMotionPreference,
} from '../services/reduceMotionPreference';

export function useReduceMotion(): boolean {
  const [systemPreference, setSystemPreference] = useState(false);
  const [settingsPreference, setSettingsPreference] = useState(getSettingsReduceMotion);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => { if (active) setSystemPreference(enabled); })
      .catch(() => undefined);
    const systemSubscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemPreference);
    const settingsSubscription = subscribeReduceMotionPreference(setSettingsPreference);
    void getSettings()
      .then((settings) => {
        setSettingsReduceMotion(settings.reduce_motion === 1);
      })
      .catch(() => undefined);
    return () => {
      active = false;
      systemSubscription.remove();
      settingsSubscription();
    };
  }, []);

  return systemPreference || settingsPreference;
}
