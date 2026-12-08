import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { GameScreen } from './GameScreen';
import { StarCatcherScreen } from './StarCatcherScreen';
import { FixTheRobotScreen } from './FixTheRobotScreen';
import type { StarGameParamList } from './StarCatcherScreen';

type GameRouteProps = NativeStackScreenProps<StarGameParamList, 'Game'>;

/**
 * One route for every mini-game. Grade-locked games get their own screen;
 * the shared four keep the existing question flow.
 */
export const GameRouteScreen: React.FC<GameRouteProps> = (props) => {
  const gameId = props.route.params?.gameId;
  if (gameId === 'star_catcher') {
    return <StarCatcherScreen {...props} />;
  }
  if (gameId === 'fix_the_robot') {
    return <FixTheRobotScreen {...props} />;
  }
  return <GameScreen {...props} />;
};
