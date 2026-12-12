import { Platform } from 'react-native';

export const brandAssets = {
  icons: {
    speaker: Platform.OS === 'web' ? '/brand/icons/speaker.png' : require('../../assets/brand/icons/speaker.png'),
  },
};
