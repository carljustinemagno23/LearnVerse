import React from 'react';
import Svg, { Circle, Rect, Path, G } from 'react-native-svg';
import { HintId, HINT_META, TIER_COLORS } from './hintConfig';
import { theme } from '../theme';

const INK = theme.colors.ink;
const CREAM = theme.colors.cream;
const SKY = theme.colors.sky;
const CORAL = theme.colors.coral;
const YELLOW = theme.colors.yellow;

const GLYPHS: Record<HintId, React.ReactNode> = {
  hear_it: (
    <>
      <Path d="M-30 -8h12l14 -14v44l-14 -14h-12Z" fill={CREAM} />
      <Path d="M4 -12Q12 0 4 12" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d="M16 -22Q30 0 16 22" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  extra_time: (
    <>
      <Circle cy={8} r={26} fill={CREAM} />
      <Rect x={-7} y={-30} width={14} height={8} rx={2} fill={CREAM} />
      <Path d="M0 8V-8M0 8l10 7" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d="M20 -16l7 -7" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  first_letter: (
    <>
      <Path d="M-34 20L-20 -16L-6 20M-29 8H-11" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M8 20h14M28 20h14" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  extra_letter: (
    <>
      <Rect x={-32} y={-28} width={38} height={38} rx={8} fill={CREAM} />
      <Rect x={-8} y={-10} width={40} height={40} rx={8} fill={SKY} />
      <Path d="M4 10h16M12 2v16" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  highlight: (
    <>
      <Path d="M22 0h8M-22 0h-8M0 22v8M0 -22v-8M15.6 15.6l5.6 5.6M-15.6 15.6l-5.6 5.6M15.6 -15.6l5.6 -5.6M-15.6 -15.6l-5.6 -5.6" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Circle r={14} fill={CREAM} />
      <Circle r={4} fill={CORAL} />
    </>
  ),
  peek: (
    <>
      <Path d="M-38 0Q0 -34 38 0Q0 34 -38 0Z" fill={CREAM} />
      <Circle r={12} fill={CORAL} />
      <Circle cx={-4} cy={-4} r={2} fill={INK} />
    </>
  ),
  remove_wrong: (
    <>
      <Rect x={-34} y={-32} width={68} height={28} rx={9} fill={CREAM} />
      <Path d="M-7 -26l14 16M7 -26l-14 16" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Rect x={-34} y={6} width={68} height={28} rx={9} fill={CREAM} />
      <Path d="M-9 21l7 7l14 -14" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  remove_two: (
    <>
      <Rect x={-30} y={-34} width={60} height={20} rx={7} fill={CREAM} />
      <Path d="M-5 -30l10 12M5 -30l-10 12" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={-30} y={-10} width={60} height={20} rx={7} fill={CREAM} />
      <Path d="M-5 -6l10 12M5 -6l-10 12" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Rect x={-30} y={14} width={60} height={20} rx={7} fill={CREAM} />
      <Path d="M-8 25l6 6l12 -12" stroke={INK} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  reveal_one: (
    <>
      <Rect x={-24} y={-24} width={48} height={48} rx={10} fill={CREAM} />
      <Path d="M0 -14Q3 -3 14 0Q3 3 0 14Q-3 3 -14 0Q-3 -3 0 -14Z" fill={YELLOW} />
    </>
  ),
  reveal_half: (
    <>
      <Circle r={28} fill={CREAM} />
      <Path d="M0 -28A28 28 0 0 1 0 28Z" fill={SKY} />
      <Path d="M0 -28V28" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  swap_question: (
    <>
      <Path d="M-28 -12H24M12 -24L26 -12L12 0" stroke={INK} strokeWidth={5} strokeLinecap="round" />
      <Path d="M28 12H-24M-12 0L-26 12L-12 24" stroke={INK} strokeWidth={5} strokeLinecap="round" />
    </>
  ),
};

type Props = { id: HintId; size?: number };

export default function HintIcon({ id, size = 96 }: Props) {
  const color = TIER_COLORS[HINT_META[id].tier];
  return (
    <Svg width={size} height={size} viewBox="0 0 124 124">
      <Circle cx={65} cy={65} r={54} fill={INK} />
      <Circle cx={60} cy={60} r={54} fill={color} stroke={INK} strokeWidth={4} />
      <G
        transform="translate(60,60) scale(0.9)"
        stroke={INK}
        strokeWidth={5}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      >
        {GLYPHS[id]}
      </G>
    </Svg>
  );
}
