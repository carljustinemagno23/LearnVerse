import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CurrencyPill } from '../components/CurrencyPill';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import HintIcon from '../hints/HintIcon';
import { HintId, HINT_META, SHOP_HINT_IDS, TIER_PRICE, Tier } from '../hints/hintConfig';
import {
  buyHint,
  getActiveGameSession,
  getOwnedHints,
  getWalletPoints,
  PurchaseBlockedByActiveGameError,
} from '../db/repositories';
import { theme } from '../theme';

interface HintShopScreenProps {
  navigation: any;
}

export const HintShopScreen: React.FC<HintShopScreenProps> = ({ navigation }) => {
  const [wallet, setWallet] = useState(0);
  const [inventory, setInventory] = useState<Partial<Record<HintId, number>>>({});
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<HintId | null>(null);
  const [message, setMessage] = useState('');
  const [restricted, setRestricted] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const activeGame = await getActiveGameSession();
      if (activeGame) {
        setRestricted(true);
        setMessage('Shopping is unavailable while playing. Finish or exit your current game to visit the Shop.');
        return;
      }

      setRestricted(false);
      const [points, owned] = await Promise.all([getWalletPoints(), getOwnedHints()]);
      setWallet(points);
      setInventory(owned);
    } catch (error) {
      console.error('Unable to load Hint Shop data:', error);
      setMessage('The Hint Shop could not load your points.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const unsubscribe = navigation.addListener('focus', () => void refresh());
    return unsubscribe;
  }, [navigation, refresh]);

  const purchase = async (hintId: HintId) => {
    if (buyingId || restricted) return;
    setBuyingId(hintId);
    setMessage('');
    try {
      const success = await buyHint(hintId);
      if (!success) {
        setMessage('Not enough points');
        return;
      }
      await refresh();
    } catch (error) {
      if (error instanceof PurchaseBlockedByActiveGameError) {
        setRestricted(true);
        setMessage(error.message);
        return;
      }
      console.error(`Unable to purchase ${hintId}:`, error);
      setMessage('Purchase failed. Please try again.');
    } finally {
      setBuyingId(null);
    }
  };

  return (
    <ScreenContainer>
      <View style={styles.header}>
        <GameButton label="Back" variant="yellow" width={90} height={48} textSize={18} onPress={() => navigation.goBack()} />
        <CurrencyPill points={wallet} />
      </View>
      {loading ? (
        <View style={styles.centered}><ActivityIndicator size="large" color={theme.colors.rewardStar} /></View>
      ) : restricted ? (
        <View style={styles.restricted}>
          <CartoonText size={17} color={theme.colors.text} mode="simple" style={styles.restrictedMessage}>
            Shopping is unavailable while playing. Finish or exit your current game to visit the Shop.
          </CartoonText>
          <GameButton
            label="Return to game"
            variant="yellow"
            width={220}
            height={58}
            textSize={17}
            onPress={() => navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Home')}
          />
        </View>
      ) : (
        <>
          {message ? (
            <View style={styles.messageToast}>
              <CartoonText size={14} color={theme.colors.ink} mode="simple">{message}</CartoonText>
            </View>
          ) : null}
          <ScrollView
            style={styles.shopScroll}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            {(Object.keys(TIER_PRICE) as Tier[]).map((tier) => (
              <Panel key={tier} title={tier[0].toUpperCase() + tier.slice(1)} style={styles.group}>
                {SHOP_HINT_IDS
                  .filter((id) => HINT_META[id].tier === tier)
                  .map((id) => {
                    const hintId = id;
                    const hint = HINT_META[hintId];
                    const owned = inventory[hintId] ?? 0;
                    const price = TIER_PRICE[tier];
                    return (
                      <View key={hintId} style={styles.row}>
                        <View style={styles.iconArea}>
                          <HintIcon id={hintId} size={64} />
                          <View style={styles.ownedBadge}>
                            <CartoonText size={12} color={theme.colors.cream} mode="simple">{owned}</CartoonText>
                          </View>
                        </View>
                        <View style={styles.details}>
                          <CartoonText size={17} color={theme.colors.ink} mode="simple" numberOfLines={2} style={styles.hintName}>{hint.label}</CartoonText>
                          <CartoonText size={12} color={theme.colors.ink} mode="simple" style={styles.description}>{hint.desc}</CartoonText>
                          <CartoonText size={12} color={theme.colors.ink} mode="simple" style={styles.ownedLine}>{`Owned: ${owned}`}</CartoonText>
                        </View>
                        <View style={styles.purchase}>
                          <CartoonText size={16} color={theme.colors.ink} mode="simple">{price}</CartoonText>
                          <GameButton
                            label={buyingId === hintId ? 'Buying…' : 'Buy'}
                            variant="yellow"
                            width={70}
                            height={44}
                            textSize={15}
                            disabled={Boolean(buyingId) || restricted || wallet < price}
                            onPress={() => void purchase(hintId)}
                          />
                        </View>
                      </View>
                    );
                  })}
              </Panel>
            ))}
            <LexiBubble pose="idle" size={78} message="Hints can only be bought here, not inside games." textSize={12} />
          </ScrollView>
        </>
      )}
    </ScreenContainer>
  );
};

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%' },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  restricted: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, gap: 20 },
  restrictedMessage: { textAlign: 'center', width: '100%' },
  shopScroll: { flex: 1, minHeight: 0, width: '100%' },
  content: { flexGrow: 1, gap: 14, paddingBottom: 28, width: '100%', alignItems: 'center' },
  group: { gap: 10, width: '100%' },
  row: { minHeight: 112, flexDirection: 'row', alignItems: 'center', gap: 10, width: '100%' },
  iconArea: { width: 70, height: 70, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  ownedBadge: { position: 'absolute', right: -1, top: -2, minWidth: 24, height: 24, paddingHorizontal: 4, borderRadius: 12, backgroundColor: theme.colors.coral, borderWidth: 1.5, borderColor: theme.colors.panelInset, alignItems: 'center', justifyContent: 'center' },
  details: { flex: 1, minWidth: 0, gap: 3 },
  hintName: { textAlign: 'left' },
  description: {},
  ownedLine: { fontWeight: '700' },
  purchase: { alignItems: 'center', justifyContent: 'center', gap: 6 },
  messageToast: { backgroundColor: theme.colors.panelInset, borderWidth: 3, borderColor: theme.colors.panelRim, borderRadius: 12, padding: 10, marginHorizontal: 12, marginBottom: 4 },
});
