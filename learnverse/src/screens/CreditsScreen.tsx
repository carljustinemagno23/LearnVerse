import React from 'react';
import { ScreenContainer } from '../components/ScreenContainer';
import { GameButton } from '../components/GameButton';
import { Panel } from '../components/Panel';
import { CartoonText } from '../components/CartoonText';
import { LexiBubble } from '../components/Lexi';
import { theme } from '../theme';

interface CreditsScreenProps {
  navigation: any;
}

const CREDITS = [
  { label: 'Developer', value: '[Developer name]' },
  { label: 'School', value: '[School name]' },
  { label: 'Adviser', value: '[Adviser name]' },
];

export const CreditsScreen: React.FC<CreditsScreenProps> = ({ navigation }) => (
  <ScreenContainer>
    <Panel title="Credits" style={styles.card}>
      <CartoonText size={32} color={theme.colors.ink} mode="simple">LearnVerse</CartoonText>
      <LexiBubble pose="hello" size={80} message="Thanks for learning with me!" textSize={13} />
      {CREDITS.map((item) => (
        <View key={item.label} style={styles.row}>
          <CartoonText size={16} color={theme.colors.ink} mode="simple" style={styles.rowText}>{item.label}</CartoonText>
          <CartoonText size={18} color={theme.colors.ink} mode="simple" style={styles.rowText}>{item.value}</CartoonText>
        </View>
      ))}
      <GameButton label="Back" variant="yellow" width="100%" height={60} textSize={22} onPress={() => navigation.goBack()} />
    </Panel>
  </ScreenContainer>
);

import { View, StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  card: { gap: 18, width: '100%' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 6, borderBottomWidth: 2, borderBottomColor: theme.colors.ink, paddingBottom: 10, width: '100%' },
  rowText: { textAlign: 'left' },
});