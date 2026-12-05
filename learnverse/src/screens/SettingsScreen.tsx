import React from 'react';
import { ScreenContainer } from '../components/ScreenContainer';
import { SettingsModal } from '../components/SettingsModal';

interface SettingsScreenProps {
  navigation: {
    goBack: () => void;
    reset: (state: { index: number; routes: Array<{ name: string }> }) => void;
  };
}

const SettingsScreen: React.FC<SettingsScreenProps> = ({ navigation }) => (
  <ScreenContainer>
    <SettingsModal
      visible
      title="Settings"
      closeLabel="Back"
      allowResetProgress
      onClose={() => navigation.goBack()}
      onResetComplete={() => navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] })}
    />
  </ScreenContainer>
);

export default SettingsScreen;