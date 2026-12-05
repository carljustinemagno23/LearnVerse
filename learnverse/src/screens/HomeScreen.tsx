import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { IconTile } from '../components/IconTile';
import { CartoonText } from '../components/CartoonText';
import { getDailyGoalProgress, getPlayer, getWalletPoints } from '../db/repositories';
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
  const [dailyGoal, setDailyGoal] = useState<{ played: number; goal: number } | null>(null);
  const [wallet, setWallet] = useState(0);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const speakRequested = useRef(false);

  useEffect(() => {
    let active = true;
    const loadPlayer = async () => {
      try {
        const [player, summary, today, points] = await Promise.all([
          getPlayer(),
          getLearnerProgressSummary(),
          getDailyGoalProgress(),
          getWalletPoints(),
        ]);
        if (active) {
          if (player?.nickname) setNickname(player.nickname);
          setGrade(player?.grade_level ?? null);
          setProgress(summary);
          setDailyGoal(today);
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

  const goalCount = dailyGoal?.goal ?? 0;
  const playedToday = dailyGoal?.played ?? 0;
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
        {dailyGoal && (
          <View style={styles.dailyGoal}>
            <CartoonText size={13} color={theme.colors.text} mode="simple" style={styles.dailyLabel}>
              {dailyGoal.played >= dailyGoal.goal ? 'Daily goal reached!' : 'Daily goal'}
            </CartoonText>
            <View style={styles.goalDots} accessibilityLabel={`${playedToday} of ${goalCount} daily games complete`}>
              {Array.from({ length: goalCount }, (_, index) => (
                <View key={index} style={[styles.goalDot, index < playedToday && styles.goalDotComplete]} />
              ))}
              <CartoonText size={12} color={theme.colors.ink} mode="simple">{`${playedToday}/${goalCount}`}</CartoonText>
            </View>
          </View>
        )}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={progress?.completedLevels ? 'Continue learning from the game map' : 'Choose your first game'}
        onPress={openGameMap}
        style={styles.continueCard}
      >
        <View style={styles.continueCopy}>
          <CartoonText size={12} color={theme.colors.ink} mode="simple">YOUR JOURNEY</CartoonText>
          <CartoonText size={17} color={theme.colors.ink} mode="simple" style={styles.continueTitle}>
            {progress?.completedLevels ? 'Ready for your next level?' : 'Choose your first game'}
          </CartoonText>
          <CartoonText size={12} color={theme.colors.ink} mode="simple">
            {progress?.completedLevels ? `${progress.completedLevels} levels completed | tap to continue` : 'Your learning map is waiting'}
          </CartoonText>
        </View>
        <CartoonText size={24} color={theme.colors.ink} mode="simple">&gt;</CartoonText>
      </Pressable>

      <View style={styles.lexiArea} onTouchStart={resetIdle}>
        {grade ? (
          <>
            <CartoonText size={28} color={theme.colors.text} mode="outline" style={styles.welcome}>
              {`Welcome back, ${nickname}!`}
            </CartoonText>
            <CartoonText size={14} color={theme.colors.text} mode="simple" style={styles.subWelcome}>
              Ready to learn more today?
            </CartoonText>
          </>
        ) : (
          <CartoonText size={22} color={theme.colors.text} mode="outline" style={styles.welcome}>
            Start your journey!
          </CartoonText>
        )}
      </View>

      <View style={styles.buttonColumn} onTouchStart={resetIdle}>
        <View style={styles.iconRow}>
          <View style={styles.iconAction}><IconTile icon="shop" size={52} color={theme.colors.settingsSecondary} style={styles.roundIcon} onPress={() => navigation.navigate('HintShop')} accessibilityLabel="Shop" /><CartoonText size={11} color={theme.colors.text} mode="simple">Shop</CartoonText></View>
          <View style={styles.iconAction}><IconTile icon="star" glyph="S" size={52} color={theme.colors.playNext} style={styles.roundIcon} onPress={() => navigation.navigate('Scoreboard')} accessibilityLabel="Scores" /><CartoonText size={11} color={theme.colors.text} mode="simple">Scores</CartoonText></View>
          <View style={styles.iconAction}><IconTile icon="heart" glyph="P" size={52} color={theme.colors.goConfirm} style={styles.roundIcon} onPress={() => navigation.navigate('Progress')} accessibilityLabel="Progress" /><CartoonText size={11} color={theme.colors.text} mode="simple">Progress</CartoonText></View>
          <View style={styles.iconAction}><IconTile icon="home" glyph="i" size={52} color={theme.colors.pink} style={styles.roundIcon} onPress={() => navigation.navigate('Credits')} accessibilityLabel="Credits" /><CartoonText size={11} color={theme.colors.text} mode="simple">Credits</CartoonText></View>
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
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    gap: 8,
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
  dailyGoal: {
    marginTop: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: theme.colors.panel,
    borderWidth: 2,
    borderColor: theme.colors.panelRim,
    borderRadius: theme.radius.panel,
    alignItems: 'center',
  },
  dailyLabel: {
    textAlign: 'center',
  },
  goalDots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 6 },
  goalDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: theme.colors.panelInset, borderWidth: 2, borderColor: theme.colors.ink },
  goalDotComplete: { backgroundColor: theme.colors.yellow },
  continueCard: {
    minHeight: 72,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    marginTop: 4,
    marginBottom: 4,
    borderRadius: theme.radius.panel,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderBottomWidth: 7,
    backgroundColor: theme.colors.cream,
  },
  continueCopy: { flex: 1, gap: 1, paddingRight: 8 },
  continueTitle: { fontWeight: '700' },
  lexiArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    maxHeight: 200,
  },
  welcome: {
    textAlign: 'center',
    marginBottom: 4,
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
  },
  iconRow: { width: '100%', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 10 },
  iconAction: { alignItems: 'center', gap: 2, minWidth: 56 },
  roundIcon: { borderRadius: 28, borderBottomWidth: 5, borderBottomColor: theme.colors.ink },
});
