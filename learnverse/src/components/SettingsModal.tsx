import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { BrandText as Text } from './BrandText';
import { Lexi } from './Lexi';
import { AppSettings, getPlayer, getSettings, resetAllData, savePlayer, saveSettings } from '../db/repositories';
import { seedGradeContent } from '../data/seed';
import { brandAssets } from '../assets/brandAssets';
import { theme } from '../theme';
import { startBackgroundMusic } from '../services/audio';
import { confirmDestructiveAction } from '../services/gameExitConfirmation';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  closeLabel?: string;
  allowResetProgress?: boolean;
  onResetComplete?: () => void;
}

const DEFAULT_SETTINGS: AppSettings = {
  music_volume: 0.5,
  sfx_volume: 0.8,
  voice_enabled: 1,
  voice_volume: 1,
  lexi_voice_enabled: 1,
  reduce_motion: 0,
  show_glove: 1,
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  visible,
  onClose,
  title = 'Options',
  closeLabel = 'Done',
  allowResetProgress = false,
  onResetComplete,
}) => {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<2 | 3>(3);
  const [trackWidths, setTrackWidths] = useState({ music_volume: 1, sfx_volume: 1, voice_volume: 1 });
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    if (!visible) return undefined;
    let active = true;
    setLoading(true);
    setMessage('');
    const load = async () => {
      try {
        const saved = await getSettings();
        const player = await getPlayer();
        if (active) {
          const loaded = { ...DEFAULT_SETTINGS, ...saved };
          settingsRef.current = loaded;
          setSettings(loaded);
          setSelectedGrade(player?.grade_level === 2 ? 2 : 3);
        }
      } catch (error) {
        console.error('Unable to load settings:', error);
        if (active) setMessage('Settings could not be loaded.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [visible]);

  const updateSettings = async (next: Partial<AppSettings>) => {
    const updated = { ...settingsRef.current, ...next };
    settingsRef.current = updated;
    setSettings(updated);
    setMessage('');
    const persist = async () => {
      await saveSettings(updated);
      if (Object.prototype.hasOwnProperty.call(next, 'music_volume')) {
        await startBackgroundMusic();
      }
    };
    const save = saveQueue.current.then(persist, persist);
    saveQueue.current = save;
    try {
      await save;
    } catch (error) {
      console.error('Unable to save settings:', error);
      if (mounted.current) setMessage('Your setting could not be saved.');
    }
  };

  const adjustVolume = (field: 'music_volume' | 'sfx_volume' | 'voice_volume', amount: number) => {
    void updateSettings({ [field]: Math.max(0, Math.min(1, settingsRef.current[field] + amount)) });
  };

  const setVolumeAt = (field: 'music_volume' | 'sfx_volume' | 'voice_volume', locationX: number) => {
    void updateSettings({ [field]: Math.max(0, Math.min(1, locationX / trackWidths[field])) });
  };

  const resetProgress = async () => {
    try {
      await resetAllData();
      if (mounted.current) {
        setMessage('Progress, points, and owned hints have been reset.');
        onResetComplete?.();
      }
    } catch (error) {
      console.error('Unable to reset progress:', error);
      if (mounted.current) setMessage('Progress could not be reset. Please try again.');
    }
  };

  const confirmResetProgress = () => {
    confirmDestructiveAction(
      'Reset game?',
      'This clears your nickname, grade, saved progress, points, and owned hints. You will start onboarding again.',
      'Reset',
      () => { void resetProgress(); }
    );
  };

  const changeGrade = (grade: 2 | 3) => {
    if (grade === selectedGrade) return;
    setSelectedGrade(grade);
    setLoading(true);
    setMessage('');
    void (async () => {
      try {
        await savePlayer('', grade);
      } catch {
        const player = await getPlayer();
        if (player) {
          await savePlayer(player.nickname, grade);
        } else {
          throw new Error('A learner profile is required.');
        }
      }
      await seedGradeContent(grade);
      if (mounted.current) setMessage(`Grade ${grade} content is ready.`);
    })().catch((error) => {
      console.error('Unable to change grade:', error);
      if (mounted.current) setMessage('Grade could not be changed.');
    }).finally(() => {
      if (mounted.current) setLoading(false);
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.panel}>
          <View style={styles.header}>
            <View style={styles.headerTitle}>
              <Lexi pose="idle" size={42} />
              <Text style={styles.title}>{title}</Text>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Close settings"
            >
              <Text style={styles.closeText}>{closeLabel}</Text>
            </Pressable>
          </View>
          {loading ? <Text style={styles.message}>Loading settings...</Text> : (
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              <View style={styles.card}>
                <Text style={styles.label}>Learning grade</Text>
                <View style={styles.volumeHeading}>
                  {([2, 3] as const).map((grade) => (
                    <Pressable
                      key={grade}
                      onPress={() => changeGrade(grade)}
                      disabled={loading}
                      style={({ pressed }) => [
                        styles.closeButton,
                        selectedGrade === grade && styles.gradeSelected,
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selectedGrade === grade }}
                      accessibilityLabel={`Grade ${grade}`}
                    >
                      <Text style={styles.closeText}>Grade {grade}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
              <View style={styles.card}>
                <View style={styles.volumeHeading}>
                  <Text style={styles.label}>Music volume</Text>
                  <Text style={styles.volume}>{Math.round(settings.music_volume * 100)}%</Text>
                </View>
                <View style={styles.sliderTouchArea}>
                  <View
                    style={styles.sliderTarget}
                    onLayout={(event) => {
                      const width = event.nativeEvent.layout.width;
                      setTrackWidths((current) => ({ ...current, music_volume: width }));
                    }}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(event) => setVolumeAt('music_volume', event.nativeEvent.locationX)}
                    onResponderMove={(event) => setVolumeAt('music_volume', event.nativeEvent.locationX)}
                    onAccessibilityAction={(event) => adjustVolume('music_volume', event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
                    accessibilityRole="adjustable"
                    accessibilityLabel="Music volume"
                    accessibilityValue={{ min: 0, max: 100, now: Math.round(settings.music_volume * 100) }}
                    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  >
                    <View style={styles.track}>
                      <View style={[styles.trackFill, { width: `${Math.round(settings.music_volume * 100)}%` }]} />
                    </View>
                  </View>
                </View>
              </View>
              <View style={styles.card}>
                <View style={styles.volumeHeading}>
                  <Text style={styles.label}>Sound effects volume</Text>
                  <Text style={styles.volume}>{Math.round(settings.sfx_volume * 100)}%</Text>
                </View>
                <View style={styles.sliderTouchArea}>
                  <View
                    style={styles.sliderTarget}
                    onLayout={(event) => {
                      const width = event.nativeEvent.layout.width;
                      setTrackWidths((current) => ({ ...current, sfx_volume: width }));
                    }}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(event) => setVolumeAt('sfx_volume', event.nativeEvent.locationX)}
                    onResponderMove={(event) => setVolumeAt('sfx_volume', event.nativeEvent.locationX)}
                    onAccessibilityAction={(event) => adjustVolume('sfx_volume', event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
                    accessibilityRole="adjustable"
                    accessibilityLabel="Sound effects volume"
                    accessibilityValue={{ min: 0, max: 100, now: Math.round(settings.sfx_volume * 100) }}
                    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  >
                    <View style={styles.track}>
                      <View style={[styles.trackFill, { width: `${Math.round(settings.sfx_volume * 100)}%` }]} />
                    </View>
                  </View>
                </View>
                <Pressable
                  onPress={() => void updateSettings({ sfx_volume: settings.sfx_volume > 0.01 ? 0 : 0.8 })}
                  style={({ pressed }) => [styles.muteButton, pressed && styles.pressed]}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: settings.sfx_volume > 0.01 }}
                  accessibilityLabel="Sound effects"
                >
                  <Text style={styles.muteText}>{settings.sfx_volume > 0.01 ? 'Sound effects on' : 'Sound effects off'}</Text>
                </Pressable>
              </View>
              <View style={styles.card}>
                <View style={styles.volumeHeading}>
                  <View style={styles.narratorHeading}>
                    <Image source={brandAssets.icons.speaker} style={styles.speakerIcon} resizeMode="contain" />
                    <Text style={styles.label}>Narrator volume</Text>
                  </View>
                  <Text style={styles.volume}>{Math.round(settings.voice_volume * 100)}%</Text>
                </View>
                <View style={styles.sliderTouchArea}>
                  <View
                    style={styles.sliderTarget}
                    onLayout={(event) => {
                      const width = event.nativeEvent.layout.width;
                      setTrackWidths((current) => ({ ...current, voice_volume: width }));
                    }}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderGrant={(event) => setVolumeAt('voice_volume', event.nativeEvent.locationX)}
                    onResponderMove={(event) => setVolumeAt('voice_volume', event.nativeEvent.locationX)}
                    onAccessibilityAction={(event) => adjustVolume('voice_volume', event.nativeEvent.actionName === 'increment' ? 0.1 : -0.1)}
                    accessibilityRole="adjustable"
                    accessibilityLabel="Narrator volume"
                    accessibilityValue={{ min: 0, max: 100, now: Math.round(settings.voice_volume * 100) }}
                    accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
                  >
                    <View style={styles.track}>
                      <View style={[styles.trackFill, { width: `${Math.round(settings.voice_volume * 100)}%` }]} />
                    </View>
                  </View>
                </View>
                <Pressable
                  onPress={() => void updateSettings({ voice_enabled: settings.voice_enabled ? 0 : 1 })}
                  style={({ pressed }) => [styles.muteButton, pressed && styles.pressed]}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: Boolean(settings.voice_enabled) }}
                  accessibilityLabel="Narrator mute"
                >
                  <Image source={brandAssets.icons.speaker} style={[styles.speakerIcon, !settings.voice_enabled && styles.mutedIcon]} resizeMode="contain" />
                  <Text style={styles.muteText}>{settings.voice_enabled ? 'Narrator on' : 'Narrator muted'}</Text>
                </Pressable>
              </View>
              <View style={styles.card}>
                <View style={styles.volumeHeading}>
                  <Text style={styles.label}>Touch glove</Text>
                  <Text style={styles.volume}>{settings.show_glove ? 'On' : 'Off'}</Text>
                </View>
                <Pressable
                  onPress={() => void updateSettings({ show_glove: settings.show_glove ? 0 : 1 })}
                  style={({ pressed }) => [styles.muteButton, pressed && styles.pressed]}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: Boolean(settings.show_glove) }}
                  accessibilityLabel="Show glove"
                >
                  <Text style={styles.muteText}>{settings.show_glove ? 'Show glove on' : 'Show glove off'}</Text>
                </Pressable>
              </View>
              {allowResetProgress ? (
                <Pressable
                  onPress={confirmResetProgress}
                  style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityLabel="Reset progress"
                >
                  <Text style={styles.resetText}>Reset progress</Text>
                </Pressable>
              ) : null}
              {message ? <Text style={styles.message}>{message}</Text> : null}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(27, 27, 47, 0.48)', padding: 16 },
  panel: { maxHeight: '90%', backgroundColor: theme.cream, borderColor: theme.ink, borderWidth: 4, borderRadius: 24, padding: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { color: theme.ink, fontSize: 24, fontWeight: '700' },
  closeButton: { minWidth: 68, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.coral, borderWidth: 3, borderColor: theme.ink },
  gradeSelected: { backgroundColor: theme.yellow, borderColor: theme.yellowBorder },
  closeText: { color: theme.ink, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.78, transform: [{ scale: 0.97 }] },
  content: { paddingBottom: 6, gap: 12 },
  card: { backgroundColor: theme.cream, borderColor: theme.ink, borderWidth: 3, borderRadius: 18, padding: 16, gap: 14 },
  label: { color: theme.ink, fontSize: 15, fontWeight: '500' },
  volumeHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  volume: { minWidth: 44, color: theme.yellow, fontWeight: '900', textAlign: 'right', fontVariant: ['tabular-nums'] },
  sliderTouchArea: { minHeight: 48, justifyContent: 'center' },
  track: { height: 16, width: '100%', borderRadius: 8, backgroundColor: theme.lilac, overflow: 'hidden', justifyContent: 'center', borderWidth: 2, borderColor: theme.ink },
  trackFill: { height: '100%', borderRadius: 8, backgroundColor: theme.mint },
  narratorHeading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  speakerIcon: { width: 26, height: 26 },
  muteButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 12, borderWidth: 3, borderColor: theme.ink, backgroundColor: theme.sky },
  muteText: { color: theme.ink, fontSize: 15, fontWeight: '700' },
  resetButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 3, borderColor: theme.ink, backgroundColor: theme.coral },
  resetText: { color: theme.ink, fontSize: 15, fontWeight: '800' },
  mutedIcon: { opacity: 0.38 },
  message: { color: theme.coral, textAlign: 'center', fontWeight: '700', padding: 12 },
  sliderTarget: { flex: 1, justifyContent: 'center' },
});
