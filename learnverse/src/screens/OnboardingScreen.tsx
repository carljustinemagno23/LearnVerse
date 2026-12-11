import React, { useMemo, useState, useEffect } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { evaluateTrophies, listTrophies, savePlayer, TrophyId } from '../db/repositories';
import { seedGradeContent } from '../data/seed';
import { speakTeacher, stopNarrator } from '../services/speech';
import { theme } from '../theme';

interface OnboardingScreenProps {
  navigation: any;
}

const AVATARS: readonly { emoji: string; unlock?: TrophyId }[] = [
  { emoji: '🦊' }, { emoji: '🐱' }, { emoji: '🐶' },
  { emoji: '🐰', unlock: 'words_100' }, { emoji: '🐻', unlock: 'words_500' },
  { emoji: '🐼', unlock: 'hard_perfect_5' }, { emoji: '🦁', unlock: 'words_2000' },
  { emoji: '🦄', unlock: 'streak_30' }, { emoji: '🐉', unlock: 'hard_perfect_100' },
  { emoji: '🦉', unlock: 'streak_7' }, { emoji: '🐲', unlock: 'boss_slayer' },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ navigation }) => {
  const [nickname, setNickname] = useState('');
  const [grade, setGrade] = useState<number | null>(3);
  const [avatar, setAvatar] = useState('🦊');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [unlockedTrophies, setUnlockedTrophies] = useState<Set<string>>(new Set());

  const trimmed = nickname.trim();
  const canStart = useMemo(
    () => trimmed.length > 0 && grade !== null && !saving,
    [grade, saving, trimmed]
  );

  useEffect(() => {
    void listTrophies().then((trophies) => {
      setUnlockedTrophies(new Set(trophies.filter((trophy) => trophy.unlockedAt !== null).map((trophy) => trophy.id)));
    }).catch((loadError) => console.error('Unable to load avatar unlocks:', loadError));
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
      await savePlayer(trimmed, grade, avatar);
      await seedGradeContent(grade);
      // The one first-time trophy: joining. Everything else counts lifetime play.
      await evaluateTrophies();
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

          <Modal
            visible={showAvatarPicker}
            transparent
            animationType="fade"
            onRequestClose={() => setShowAvatarPicker(false)}
          >
            <View style={styles.avatarPickerOverlay}>
              <View style={styles.avatarPicker}>
                <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.avatarPickerTitle}>
                  Choose your avatar
                </CartoonText>
                <ScrollView style={styles.avatarScroll} contentContainerStyle={styles.avatarGrid} showsVerticalScrollIndicator>
                  {AVATARS.map((item, index) => {
                    const unlocked = !item.unlock || unlockedTrophies.has(item.unlock);
                    return (
                    <Pressable
                      key={`${item.emoji}-${index}`}
                      onPress={() => {
                        if (!unlocked) return;
                        setAvatar(item.emoji);
                        speakTeacher('Avatar selected');
                      }}
                      style={({ pressed }) => [
                        styles.avatarOption,
                        avatar === item.emoji && styles.avatarOptionSelected,
                        !unlocked && styles.avatarOptionLocked,
                        pressed && styles.avatarOptionPressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={unlocked ? item.emoji : `${item.emoji}, unlock with ${item.unlock}`}
                      accessibilityState={{ selected: avatar === item.emoji, disabled: !unlocked }}
                      disabled={!unlocked}
                    >
                      <CartoonText size={36} color={theme.colors.text}>{item.emoji}</CartoonText>
                      {!unlocked && <CartoonText size={9} color={theme.colors.ink} mode="simple">{item.unlock?.replace(/_/g, ' ') ?? 'Locked'}</CartoonText>}
                    </Pressable>
                    );
                  })}
                </ScrollView>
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
          </Modal>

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
    flex: 1,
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
    padding: 16,
    gap: 12,
    alignItems: 'center',
    maxHeight: '85%',
  },
  avatarPickerTitle: { textAlign: 'center' },
  avatarScroll: { width: '100%', flexShrink: 1 },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    gap: 8,
    paddingBottom: 8,
  },
  avatarOption: {
    width: '31%',
    minHeight: 64,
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
  avatarOptionLocked: { opacity: 0.42 },
  avatarOptionPressed: {
    transform: [{ scale: 0.9 }],
  },
});
