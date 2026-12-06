import React, { useMemo, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { savePlayer } from '../db/repositories';
import { seedGradeContent } from '../data/seed';
import { speakTeacher, stopNarrator } from '../services/speech';
import { theme } from '../theme';

interface OnboardingScreenProps {
  navigation: any;
}

const AVATARS = [
  '🦊', '🐱', '🐶', '🐰', '🐻', '🐼', '🐨', '🦁', '🐸', '🐵',
  '🐯', '🐮', '🐷', '🐸', '🐔', '🐧', '🐦', '🦄', '🐉', '🦋',
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ navigation }) => {
  const [nickname, setNickname] = useState('');
  const [grade, setGrade] = useState<number | null>(3);
  const [avatar, setAvatar] = useState('🦊');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);

  const trimmed = nickname.trim();
  const canStart = useMemo(
    () => trimmed.length > 0 && grade !== null && !saving,
    [grade, saving, trimmed]
  );

  useEffect(() => {
    const speakWelcome = async () => {
      await speakTeacher("Hi! I'm Lexi, your learning buddy. What should I call you?");
    };
    speakWelcome();
    return () => { void stopNarrator(); };
  }, []);

  const start = async () => {
    if (!canStart || grade === null) return;
    setSaving(true);
    setError('');
    try {
      setStatus('Saving your profile...');
      await savePlayer(trimmed, grade);
      await seedGradeContent(grade);
      setStatus('Ready!');
      navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    } catch (err) {
      console.error('Unable to finish onboarding:', err);
      setError('We could not save your profile. Please try again.');
      setSaving(false);
      setStatus('');
    }
  };

  return (
    <ScreenContainer keyboardAvoiding>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <CartoonText size={30} color={theme.colors.rewardStar} mode="outline">Welcome to LearnVerse</CartoonText>

          <LexiBubble
            pose="hello"
            size={118}
            message="Hi! I'm Lexi, your learning buddy. What should I call you?"
            textSize={14}
            stacked
          />

          <View style={styles.card}>
            <CartoonText size={17} color={theme.colors.ink} mode="simple" style={styles.label}>
              Your nickname
            </CartoonText>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="Type your name"
              placeholderTextColor={theme.muted}
              maxLength={12}
              autoCapitalize="words"
              autoCorrect={false}
              editable={!saving}
              style={styles.input}
              accessibilityLabel="Nickname"
              onFocus={() => speakTeacher("Type your nickname here")}
            />
          </View>

          <View style={styles.card}>
            <CartoonText size={17} color={theme.colors.ink} mode="simple" style={styles.label}>
              Choose your avatar
            </CartoonText>
            <Pressable
              onPress={() => { setShowAvatarPicker(true); speakTeacher("Choose your avatar"); }}
              style={styles.avatarButton}
              accessibilityRole="button"
              accessibilityLabel={`Current avatar: ${avatar}`}
            >
              <CartoonText size={48} color={theme.colors.text} style={styles.avatarDisplay}>{avatar}</CartoonText>
              <CartoonText size={12} color={theme.colors.ink} mode="simple">Tap to change</CartoonText>
            </Pressable>
          </View>

          <View style={styles.card}>
            <CartoonText size={17} color={theme.colors.ink} mode="simple" style={styles.label}>Choose your grade</CartoonText>
            <View style={styles.gradeList}>
              {[2, 3].map((gradeOption) => (
                <Pressable
                  key={gradeOption}
                  onPress={() => setGrade(gradeOption)}
                  style={({ pressed }) => [
                    styles.gradeCard,
                    grade === gradeOption && styles.gradeCardSelected,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: grade === gradeOption }}
                  accessibilityLabel={`Grade ${gradeOption}`}
                >
                  <View style={styles.gradeHeading}>
                    <CartoonText size={17} color={theme.colors.ink} mode="simple">{`Grade ${gradeOption}`}</CartoonText>
                  </View>
                  <CartoonText size={12} color={theme.colors.ink} mode="simple" style={styles.gradeCaption}>
                    {gradeOption === 2 ? 'Foundations and early reading skills' : 'Sight words, sentences, and stories'}
                  </CartoonText>
                </Pressable>
              ))}
            </View>
          </View>

          {showAvatarPicker && (
            <View style={styles.avatarPickerOverlay}>
              <View style={styles.avatarPicker}>
                <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.avatarPickerTitle}>
                  Choose your avatar
                </CartoonText>
                <View style={styles.avatarGrid}>
                  {AVATARS.map((a, index) => (
                    <Pressable
                      key={`${a}-${index}`}
                      onPress={() => { setAvatar(a); setShowAvatarPicker(false); speakTeacher("Avatar selected"); }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        avatar === a && styles.avatarOptionSelected,
                        pressed && styles.avatarOptionPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={a}
                      accessibilityState={{ selected: avatar === a }}
                    >
                      <CartoonText size={36} color={theme.colors.text}>{a}</CartoonText>
                    </Pressable>
                  ))}
                </View>
                <GameButton
                  label="Done"
                  variant="green"
                  height={48}
                  textSize={18}
                  onPress={() => setShowAvatarPicker(false)}
                  width="60%"
                />
              </View>
            </View>
          )}

          {error ? <CartoonText size={13} color={theme.colors.coral} mode="simple">{error}</CartoonText> : null}

          <GameButton
            label={saving ? 'Setting up...' : 'Start learning'}
            variant="green"
            height={62}
            textSize={22}
            disabled={!canStart}
            onPress={() => void start()}
          />

          {saving ? (
            <View style={styles.statusRow}>
              <ActivityIndicator color={theme.colors.rewardStar} />
              <CartoonText size={13} color={theme.colors.cream} mode="simple">{status}</CartoonText>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: 'transparent' },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 34, gap: 16, alignItems: 'center', width: '100%' },
  card: {
    width: '100%',
    backgroundColor: theme.colors.panelInset,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    borderRadius: 22,
    padding: 16,
    gap: 10,
  },
  label: { textAlign: 'left' },
  input: {
    minHeight: 52,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    backgroundColor: theme.colors.cream,
    paddingHorizontal: 14,
    color: theme.colors.ink,
    fontSize: 18,
    fontWeight: '700',
  },
  gradeList: { gap: 10 },
  gradeCard: {
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 16,
    backgroundColor: theme.colors.cream,
    padding: 12,
    gap: 5,
  },
  gradeCardSelected: { backgroundColor: theme.colors.yellow, borderColor: theme.colors.yellowBorder },
  gradeHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gradeCaption: { textAlign: 'left', opacity: 0.85 },
  radio: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.cream,
  },
  radioSelected: { backgroundColor: theme.colors.goConfirm },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.ink },
  note: { textAlign: 'left', opacity: 0.75 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  avatarButton: {
    alignItems: 'center',
    gap: 6,
    padding: 12,
    backgroundColor: theme.colors.cream,
    borderWidth: 2,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    width: '100%',
  },
  avatarDisplay: { lineHeight: 60 },
  avatarPickerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(26, 10, 48, 0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  avatarPicker: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: theme.colors.panelInset,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    borderRadius: 20,
    padding: 20,
    gap: 16,
    alignItems: 'center',
  },
  avatarPickerTitle: { textAlign: 'center' },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    maxHeight: 200,
  },
  avatarOption: {
    width: 64,
    height: 64,
    borderRadius: 16,
    backgroundColor: theme.colors.cream,
    borderWidth: 2,
    borderColor: theme.colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOptionSelected: {
    borderColor: theme.colors.playNext,
    borderWidth: 4,
    backgroundColor: theme.colors.yellow,
  },
  avatarOptionPressed: {
    transform: [{ scale: 0.9 }],
  },
});
