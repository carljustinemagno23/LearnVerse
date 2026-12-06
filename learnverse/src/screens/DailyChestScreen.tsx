import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { getDailyChestStatus, claimDailyChest, DailyChestStatus, ChestReward } from '../db/repositories/trophyRepository';
import { theme } from '../theme';

interface DailyChestScreenProps {
  navigation: { goBack: () => void; addListener: (event: 'focus', callback: () => void) => () => void };
}

function countdown(readyAt: number, now: number): string {
  const remaining = Math.max(0, readyAt - now);
  const hours = Math.floor(remaining / 3_600_000);
  const minutes = Math.floor((remaining % 3_600_000) / 60_000);
  const seconds = Math.floor((remaining % 60_000) / 1000);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export const DailyChestScreen: React.FC<DailyChestScreenProps> = ({ navigation }) => {
  const [status, setStatus] = useState<DailyChestStatus | null>(null);
  const [reward, setReward] = useState<ChestReward | null>(null);
  const [now, setNow] = useState(Date.now());
  const [busy, setBusy] = useState(false);
  const rewardPop = useSharedValue(0);
  const rewardPopStyle = useAnimatedStyle(() => ({
    opacity: interpolate(rewardPop.value, [0, 1], [0, 1]),
    transform: [{ scale: interpolate(rewardPop.value, [0, 1], [0.75, 1]) }],
  }));

  const load = useCallback(async () => {
    setStatus(await getDailyChestStatus());
    setNow(Date.now());
  }, []);

  useEffect(() => {
    void load().catch((error) => console.error('Unable to load Daily Chest:', error));
    const unsubscribe = navigation.addListener('focus', () => {
      void load().catch((error) => console.error('Unable to refresh Daily Chest:', error));
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { unsubscribe(); clearInterval(timer); };
  }, [load, navigation]);

  const claim = async () => {
    setBusy(true);
    try {
      const result = await claimDailyChest();
      setReward(result);
      if (result.claimed) rewardPop.value = withSpring(1, { damping: 10, stiffness: 180 });
      await load();
    } catch (error) {
      console.error('Unable to open Daily Chest:', error);
    } finally {
      setBusy(false);
    }
  };

  const readyAt = status?.readyAt ?? 0;
  const available = readyAt <= now;
  const isBigChest = (status?.streak ?? 0) > 0 && (status?.streak ?? 0) % 7 === 6;

  return (
    <ScreenContainer>
      <View style={styles.content}>
        <CartoonText size={28} color={theme.colors.rewardStar} mode="outline">Daily Chest</CartoonText>
        <CartoonText size={68} color={theme.colors.yellow} mode="simple">{isBigChest ? '🎁✨' : '🎁'}</CartoonText>
        <CartoonText size={16} color={theme.colors.text} mode="simple">
          {`Daily open streak: ${status?.streak ?? 0} ${(status?.streak ?? 0) === 1 ? 'day' : 'days'}`}
        </CartoonText>
        {status ? (
          <CartoonText size={15} color={theme.colors.text} mode="outline">
            {available ? 'Your chest is ready!' : `Next chest in ${countdown(readyAt, now)}`}
          </CartoonText>
        ) : <ActivityIndicator color={theme.colors.rewardStar} />}
        {reward?.claimed ? (
          <Animated.View style={[styles.rewardCard, rewardPopStyle]}>
            <CartoonText size={18} color={theme.colors.ink} mode="outline">
              {reward.stars > 0 ? `You found ${reward.stars} stars!` : `You found ${reward.freeHints} free hint${reward.freeHints === 1 ? '' : 's'}!`}
            </CartoonText>
            {reward.streak % 7 === 0 ? <CartoonText size={14} color={theme.colors.ink} mode="simple">7-day streak! Bigger chest unlocked!</CartoonText> : null}
            {reward.newlyUnlocked.length > 0 ? <CartoonText size={13} color={theme.colors.ink} mode="simple">You earned a new trophy!</CartoonText> : null}
          </Animated.View>
        ) : null}
        <GameButton
          label={busy ? 'Opening...' : 'Open chest'}
          variant="yellow"
          height={56}
          disabled={!available || busy || !status}
          onPress={() => void claim()}
        />
        <GameButton label="Back" variant="green" height={48} onPress={() => navigation.goBack()} />
      </View>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  content: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: 16 },
  rewardCard: { width: '100%', alignItems: 'center', gap: 6, padding: 16, borderRadius: 18, borderWidth: 3, borderColor: theme.colors.ink, backgroundColor: theme.colors.panelInset },
});
