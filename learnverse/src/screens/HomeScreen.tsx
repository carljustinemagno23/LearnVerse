import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { Lexi } from '../components/Lexi';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { getLearnerProgressSummary, LearnerProgressSummary } from '../progression/repository';
import { greetHome, stopNarrator } from '../services/speech';
import { theme } from '../theme';

interface HomeScreenProps {
  navigation: any;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation }) => {
  const isFocused = useIsFocused();
  const [nickname, setNickname] = useState('friend');
  const [grade, setGrade] = useState<number | null>(null);
  const [progress, setProgress] = useState<LearnerProgressSummary | null>(null);
  const [wallet, setWallet] = useState(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakRequested = useRef(false);

  useEffect(() => {
    let active = true;
    const loadPlayer = async () => {
      try {
        const [player, summary, points] = await Promise.all([
          getPlayer(),
          getLearnerProgressSummary(),
          getWalletPoints(),
        ]);
        if (active) {
          if (player?.nickname) setNickname(player.nickname);
          setGrade(player?.grade_level ?? null);
          setProgress(summary);
          setWallet(points);
        }
      } catch (error) {
        console.error('Unable to load the player data:', error);
      }
    };
    void loadPlayer();
    const unsubscribe = navigation.addListener('focus', () => { void loadPlayer(); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  useEffect(() => {
    if (!isFocused) {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
      return undefined;
    }

    const speakPlay = async () => {
      if (speakRequested.current) return;
      speakRequested.current = true;
      await greetHome(false);
    };

    const resetIdleTimer = () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
      idleTimer.current = setTimeout(() => {
        if (isFocused) {
          void speakPlay();
        }
      }, 6000);
    };

    void speakPlay();
    resetIdleTimer();

    const unsubscribeFocus = navigation.addListener('focus', () => {
      void speakPlay();
      resetIdleTimer();
    });
    const unsubscribeBlur = navigation.addListener('blur', () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      speakRequested.current = false;
    });

    return () => {
      if (idleTimer.current) {
        clearTimeout(idleTimer.current);
        idleTimer.current = null;
      }
      unsubscribeFocus();
      unsubscribeBlur();
      void stopNarrator();
    };
  }, [isFocused, navigation]);

  useEffect(() => {
    if (BackHandler) {
      const handleBackPress = () => true;
      BackHandler.addEventListener('hardwareBackPress', handleBackPress);
      return () => BackHandler.removeEventListener('hardwareBackPress', handleBackPress);
    }
    return undefined;
  }, []);

  const resetIdle = useCallback(() => {
    if (!isFocused) return;
    if (idleTimer.current) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
    speakRequested.current = false;
    idleTimer.current = setTimeout(() => {
      if (isFocused) {
        void greetHome(false);
      }
    }, 6000);
  }, [isFocused]);

  const openGameMap = () => navigation.navigate('GameSelect');

  return (
    <ScreenContainer style={{ backgroundColor: 'transparent' }}>
      <View style={styles.topStats}>
        {grade && (
          <View style={styles.statRow}>
            <View style={styles.statItem}>
              <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>GRADE</CartoonText>
              <CartoonText size={20} color={theme.colors.text} mode="outline" style={styles.statValue}>{grade}</CartoonText>
            </View>
            <View style={styles.statItem}>
              <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>LEVELS</CartoonText>
              <CartoonText size={20} color={theme.colors.text} mode="outline" style={styles.statValue}>{progress?.completedLevels ?? 0}</CartoonText>
            </View>
            <View style={styles.statItem}>
              <CartoonText size={12} color={theme.colors.text} mode="simple" style={styles.statLabel}>POINTS</CartoonText>
              <CartoonText size={20} color={theme.colors.rewardStar} mode="outline" style={styles.statValue}>{wallet.toLocaleString()}</CartoonText>
            </View>
          </View>
        )}
      </View>

      <View style={styles.lexiArea} onTouchStart={resetIdle}>
        {grade ? (
          <>
            <Lexi pose="hello" size={112} accessibilityLabel="Lexi the fox" />
            <View style={styles.welcomeTextWrap}>
              <CartoonText size={28} color={theme.colors.text} mode="outline" style={styles.welcome}>
                {`Welcome back, ${nickname}!`}
              </CartoonText>
              <CartoonText size={14} color={theme.colors.text} mode="simple" style={styles.subWelcome}>
                Ready to learn more today?
              </CartoonText>
            </View>
          </>
        ) : (
          <View style={styles.welcomeTextWrap}>
            <CartoonText size={22} color={theme.colors.text} mode="outline" style={styles.welcome}>
              Start your journey!
            </CartoonText>
          </View>
        )}
      </View>

      <View style={styles.buttonColumn} onTouchStart={resetIdle}>
        <View style={styles.homeCardGrid}>
          <Pressable onPress={() => navigation.navigate('DailyChest')} style={[styles.homeCard, { backgroundColor: theme.colors.yellow }]} accessibilityRole="button">
            <CartoonText size={23} color={theme.colors.ink} mode="simple">🎁</CartoonText>
            <CartoonText size={13} color={theme.colors.ink} mode="simple">Daily Chest</CartoonText>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('TrophyRoom')} style={[styles.homeCard, { backgroundColor: theme.colors.rewardStar }]} accessibilityRole="button">
            <CartoonText size={23} color={theme.colors.ink} mode="simple">🏆</CartoonText>
            <CartoonText size={13} color={theme.colors.ink} mode="simple">Trophy Room</CartoonText>
          </Pressable>
          <Pressable onPress={() => navigation.navigate('Scoreboard')} style={[styles.homeCard, { backgroundColor: theme.colors.playNext }]} accessibilityRole="button">
            <CartoonText size={23} color={theme.colors.ink} mode="simple">📈</CartoonText>
            <CartoonText size={13} color={theme.colors.ink} mode="simple">My Progress</CartoonText>
          </Pressable>
          <Pressable onPress={openGameMap} style={[styles.homeCard, { backgroundColor: theme.colors.goConfirm }]} accessibilityRole="button">
            <CartoonText size={23} color={theme.colors.ink} mode="simple">🚀</CartoonText>
            <CartoonText size={13} color={theme.colors.ink} mode="simple">Choose a Game</CartoonText>
          </Pressable>
        </View>
        <GameButton label="Settings" variant="yellow" height={48} textSize={15} delay={320} onPress={() => navigation.navigate('Settings')} width="56%" />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  topStats: {
    width: '100%',
    paddingTop: 8,
    paddingBottom: 4,
    zIndex: 2,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 18,
    // Opaque so drifting stars can never show through the stat labels.
    backgroundColor: theme.colors.bgTop,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statLabel: {
    marginBottom: 2,
  },
  statValue: {
    fontWeight: '700',
  },
  lexiArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    maxHeight: 220,
    zIndex: 2,
  },
  welcomeTextWrap: {
    alignItems: 'center',
    marginTop: 4,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 18,
    // Keeps the moving background behind the words, never between letters.
    backgroundColor: theme.colors.bgTop,
  },
  welcome: {
    textAlign: 'center',
    marginBottom: 2,
  },
  subWelcome: {
    textAlign: 'center',
    opacity: 0.85,
  },
  buttonColumn: {
    width: '100%',
    maxWidth: 320,
    alignItems: 'center',
    gap: 14,
    paddingBottom: 24,
    zIndex: 2,
  },
  homeCardGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  homeCard: { width: '47%', minWidth: 0, minHeight: 76, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 16, paddingHorizontal: 6 },
});
