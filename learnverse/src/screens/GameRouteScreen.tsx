import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GameScreen } from './GameScreen';
import { StarCatcherScreen } from './StarCatcherScreen';
import type { StarGameParamList } from './StarCatcherScreen';

type GameRouteProps = NativeStackScreenProps<StarGameParamList, 'Game'>;

/**
 * One route for every mini-game. Grade-locked games get their own screen;
 * the shared four keep the existing question flow.
 */
export const GameRouteScreen: React.FC<GameRouteProps> = (props) => {
  if (props.route.params?.gameId === 'star_catcher') {
    return <StarCatcherScreen {...props} />;
  }
  return <GameScreen {...props} />;
};
