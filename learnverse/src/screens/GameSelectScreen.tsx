import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { ScreenContainer } from '../components/ScreenContainer';
import { IconTile } from '../components/IconTile';
import { CurrencyPill } from '../components/CurrencyPill';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { getGameRegistry } from '../games/registry';
import { getPlayer, getWalletPoints } from '../db/repositories';
import { theme } from '../theme';

interface GameSelectScreenProps {
  navigation: any;
}

/** Games are planets on a galaxy map. The first game is at the bottom and the path climbs upward. */
export const GameSelectScreen: React.FC<GameSelectScreenProps> = ({ navigation }) => {
  const [wallet, setWallet] = useState(0);
  const [grade, setGrade] = useState<2 | 3 | null>(null);
  const isFocused = useIsFocused();

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [points, player] = await Promise.all([getWalletPoints(), getPlayer()]);
        if (!active) return;
        setWallet(points);
        setGrade(player?.grade_level === 2 ? 2 : player?.grade_level === 3 ? 3 : null);
      } catch (error) {
        console.error('Unable to load points on game select:', error);
      }
    };
    const unsubscribe = navigation.addListener('focus', () => { void load(); });
    if (navigation.isFocused()) void load();
    return () => {
      active = false;
      unsubscribe();
    };
  }, [navigation]);

  useEffect(() => {
    if (!isFocused) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (navigation.canGoBack()) navigation.popTo('Home');
      else navigation.navigate('Home');
      return true;
    });
    return () => subscription.remove();
  }, [isFocused, navigation]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <IconTile icon="back" size={48} onPress={() => navigation.popTo('Home')} accessibilityLabel="Back" />
        {grade ? <CartoonText size={16} color={theme.colors.text} mode="outline">{`Grade ${grade}`}</CartoonText> : null}
        <CurrencyPill points={wallet} />
      </View>
      <CartoonText size={26} color={theme.colors.rewardStar} mode="outline" style={styles.title}>Choose a Game</CartoonText>
      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.lexiRow}>
          <LexiBubble pose="thinking" size={64} message="Choose a learning adventure!" textSize={12} />
        </View>
        {grade === null ? (
          <View style={styles.loadingRow}>
            <ActivityIndicator color={theme.colors.rewardStar} size="large" />
          </View>
        ) : (
          <View style={styles.gameGrid}>
            {getGameRegistry(grade).map((game, index) => (
              <Pressable
                key={game.id}
                onPress={() => navigation.navigate('LearningPath', { gameId: game.id })}
                style={styles.gameCard}
                accessibilityRole="button"
                accessibilityLabel={`${game.title} game path`}
              >
                <CartoonText size={14} color={theme.colors.ink} mode="outline" style={styles.gameNumber}>{index + 1}</CartoonText>
                <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.gameTitle}>{game.title}</CartoonText>
                <CartoonText size={12} color={theme.colors.ink} mode="simple">Ready</CartoonText>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, width: '100%' },
  title: { textAlign: 'center', marginTop: 4, width: '100%' },
  scroll: { flex: 1, width: '100%' },
  lexiRow: { width: '100%', marginVertical: 8 },
  loadingRow: { width: '100%', minHeight: 160, alignItems: 'center', justifyContent: 'center' },
  gameGrid: { width: '100%', gap: 12, paddingBottom: 24 },
  gameCard: {
    minHeight: 96,
    width: '100%',
    borderRadius: 18,
    borderWidth: 3,
    borderColor: theme.colors.panelRim,
    backgroundColor: theme.colors.panelInset,
    padding: 14,
    gap: 6,
  },
  gameNumber: { position: 'absolute', right: 12, top: 10 },
  gameTitle: { maxWidth: '82%' },
});
