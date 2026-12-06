import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { CartoonText } from '../components/CartoonText';
import { Trophy, listTrophies } from '../db/repositories/trophyRepository';
import { theme } from '../theme';

interface TrophyRoomScreenProps {
  navigation: { goBack: () => void; addListener: (event: 'focus', callback: () => void) => () => void };
}

export const TrophyRoomScreen: React.FC<TrophyRoomScreenProps> = ({ navigation }) => {
  const [trophies, setTrophies] = useState<Trophy[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTrophies(await listTrophies());
    } catch (error) {
      console.error('Unable to load trophies:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    return navigation.addListener('focus', () => { void load(); });
  }, [load, navigation]);

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <GameButton label="Back" variant="yellow" width={90} height={48} onPress={() => navigation.goBack()} />
        <CartoonText size={23} color={theme.colors.rewardStar} mode="outline">Trophy Room</CartoonText>
        <View style={{ width: 90 }} />
      </View>
      {loading ? <View style={styles.center}><ActivityIndicator color={theme.colors.rewardStar} /></View> : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
          {trophies.map((trophy) => {
            const unlocked = trophy.unlockedAt !== null;
            return (
              <View key={trophy.id} style={[styles.trophy, !unlocked && styles.locked]}>
                <CartoonText size={32} color={theme.colors.ink} mode="simple">{unlocked ? '🏆' : '🔒'}</CartoonText>
                <CartoonText size={14} color={theme.colors.ink} mode="outline" style={styles.name}>{trophy.name}</CartoonText>
                <CartoonText size={11} color={theme.colors.ink} mode="simple" style={styles.description}>{trophy.description}</CartoonText>
                <CartoonText size={25} color={theme.colors.ink} mode="simple">{trophy.avatar}</CartoonText>
                <CartoonText size={10} color={theme.colors.ink} mode="simple">{unlocked ? 'Avatar unlocked' : 'Earn trophy to unlock'}</CartoonText>
              </View>
            );
          })}
        </ScrollView>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56 },
  scroll: { flex: 1, width: '100%' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, paddingVertical: 12 },
  trophy: { width: '47%', minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 5, padding: 10, borderWidth: 3, borderColor: theme.colors.ink, borderRadius: 18, backgroundColor: theme.colors.yellow },
  locked: { opacity: 0.45, backgroundColor: theme.colors.panelInset },
  name: { textAlign: 'center' },
  description: { textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
