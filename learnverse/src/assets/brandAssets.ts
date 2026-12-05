import { Platform } from 'react-native';

const icons = {
  back: Platform.OS === 'web' ? '/brand/icons/back.png' : require('../../assets/brand/icons/back.png'),
  coin: Platform.OS === 'web' ? '/brand/icons/coin.png' : require('../../assets/brand/icons/coin.png'),
  heart: Platform.OS === 'web' ? '/brand/icons/heart.png' : require('../../assets/brand/icons/heart.png'),
  pause: Platform.OS === 'web' ? '/brand/icons/pause.png' : require('../../assets/brand/icons/pause.png'),
  play: Platform.OS === 'web' ? '/brand/icons/play.png' : require('../../assets/brand/icons/play.png'),
  settings: Platform.OS === 'web' ? '/brand/icons/settings.png' : require('../../assets/brand/icons/settings.png'),
  shop: Platform.OS === 'web' ? '/brand/icons/shop.png' : require('../../assets/brand/icons/shop.png'),
  speaker: Platform.OS === 'web' ? '/brand/icons/speaker.png' : require('../../assets/brand/icons/speaker.png'),
  star: Platform.OS === 'web' ? '/brand/icons/star.png' : require('../../assets/brand/icons/star.png'),
};

export const brandAssets = {
  appIcon: Platform.OS === 'web' ? '/brand/learnverse-app-icon.png' : require('../../assets/brand/learnverse-app-icon.png'),
  logo: Platform.OS === 'web' ? '/brand/learnverse-logo.png' : require('../../assets/brand/learnverse-logo.png'),
  homeLogo: Platform.OS === 'web' ? '/brand/learnverse-logo-transparent.png' : require('../../assets/brand/learnverse-logo-transparent.png'),
  fullLogo: Platform.OS === 'web' ? '/brand/learnverse-logo-full.png' : require('../../assets/brand/learnverse-logo-full.png'),
  icons,
};