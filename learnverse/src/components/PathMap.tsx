import React, { useEffect, useState } from 'react';
import { Image, ImageSourcePropType, LayoutChangeEvent, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { CartoonText } from './CartoonText';
import { theme } from '../theme';

export type MapNodeState = 'done' | 'current' | 'open' | 'locked';

/** Fixed 2-decimal number so the path never contains exponent notation. */
function fix(value: number): string {
  const fixed = value.toFixed(2);
  return fixed === '-0.00' ? '0.00' : fixed;
}

export interface MapNode {
  key: string;
  /** Short text inside the node, usually the level number. */
  label: string;
  /** Optional picture shown instead of the label. */
  icon?: ImageSourcePropType;
  /** First line under the node. */
  title?: string;
  /** Second line under the node. */
  sub?: string;
  state: MapNodeState;
  /** Banner drawn under the node, used to start a new zone such as a tier. */
  zone?: string;
}

interface PathMapProps {
  nodes: MapNode[];
  mapTheme?: 'planet' | 'rocket' | 'alien' | 'blackhole';
  onPressNode: (node: MapNode) => void;
  /** Called once with the y position of the current node (or the first node) so a screen can scroll to it. */
  onFocusY?: (y: number) => void;
}

const STEP = 112;
const PAD_TOP = 40;
const PAD_BOTTOM = 90;
const FRACTIONS = [0.5, 0.26, 0.72, 0.32, 0.74, 0.28] as const;
const DOT_YELLOW = '#F8EC55';

const nodeColors: Record<MapNodeState, string> = {
  done: theme.colors.settingsSecondary,
  current: theme.colors.pink,
  open: theme.colors.mint,
  locked: theme.colors.locked,
};

const stateWord: Record<MapNodeState, string> = {
  done: 'completed',
  current: 'current, tap to play',
  open: 'open',
  locked: 'locked',
};

const MapNodeView: React.FC<{ node: MapNode; x: number; y: number; mapTheme: NonNullable<PathMapProps['mapTheme']>; onPress: () => void }> = ({ node, x, y, mapTheme, onPress }) => {
  const current = node.state === 'current';
  const size = current ? 80 : 64;
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (!current) return undefined;
    pulse.value = withRepeat(withTiming(1.08, { duration: 700 }), -1, true);
    return () => cancelAnimation(pulse);
  }, [current, pulse]);
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  const disabled = node.state === 'locked' || node.state === 'done';
  const background = node.state === 'locked' ? theme.colors.locked : mapTheme === 'blackhole' ? '#3A236E' : mapTheme === 'alien' ? '#75D86A' : mapTheme === 'rocket' ? '#61B9F2' : nodeColors[node.state];
  return (
    <View pointerEvents="box-none" style={[styles.nodeWrap, { left: x - 70, top: y - size / 2, width: 140 }]}>
      {current ? <View style={styles.playTag}><CartoonText size={12} color={theme.colors.ink} mode="simple">PLAY</CartoonText></View> : null}
      <Animated.View style={pulseStyle}>
        <Pressable
          onPress={onPress}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel={`${node.title ?? `Level ${node.label}`}, ${stateWord[node.state]}`}
          style={[styles.node, { width: size, height: size, borderRadius: size / 2, backgroundColor: background, opacity: node.state === 'locked' ? 0.75 : 1 }]}
        >
          {mapTheme === 'planet' && node.state !== 'locked' ? (
            <View pointerEvents="none" style={styles.planetRing}>
              <View style={styles.craterOne} />
              <View style={styles.craterTwo} />
            </View>
          ) : null}
          {node.icon ? (
            <Image source={node.icon} style={{ width: size * 0.62, height: size * 0.62 }} resizeMode="contain" />
          ) : node.state === 'locked' ? (
            <CartoonText size={22} color={theme.colors.lockedDark} mode="simple">🔒</CartoonText>
          ) : mapTheme !== 'planet' ? (
            <View style={styles.modeNode}>
              <CartoonText size={21} color={theme.colors.cream} mode="simple">
                {mapTheme === 'rocket' ? '🚀' : mapTheme === 'alien' ? '👽' : '🕳️'}
              </CartoonText>
              <CartoonText size={15} color={theme.colors.cream} mode="simple">{node.label}</CartoonText>
            </View>
          ) : (
            <CartoonText size={current ? 30 : 24} color={theme.colors.ink} mode="simple">{node.label}</CartoonText>
          )}
        </Pressable>
      </Animated.View>
      {node.title ? <CartoonText size={13} color={theme.colors.text} mode="outline" numberOfLines={2} style={styles.caption}>{node.title}</CartoonText> : null}
      {node.sub ? <CartoonText size={12} color={theme.colors.text} mode="outline" style={styles.caption}>{node.sub}</CartoonText> : null}
    </View>
  );
};

/** A winding, dotted path of chunky nodes. The first node sits at the bottom and the path climbs upward. */
export const PathMap: React.FC<PathMapProps> = ({ nodes, mapTheme = 'planet', onPressNode, onFocusY }) => {
  const window = useWindowDimensions();
  const [width, setWidth] = useState(window.width - 32);
  const count = nodes.length;
  const height = PAD_TOP + PAD_BOTTOM + Math.max(0, count - 1) * STEP;

  const points = nodes.map((_, i) => {
    const raw = FRACTIONS[i % FRACTIONS.length] * width;
    return { x: Math.min(width - 48, Math.max(48, raw)), y: height - PAD_BOTTOM - i * STEP };
  });

  let d = '';
  points.forEach((p, i) => {
    if (i === 0) { d = `M${fix(p.x)} ${fix(p.y)}`; return; }
    const prev = points[i - 1];
    const mid = (prev.y + p.y) / 2;
    d += ` C${fix(prev.x)} ${fix(mid)} ${fix(p.x)} ${fix(mid)} ${fix(p.x)} ${fix(p.y)}`;
  });

  const focusIndex = Math.max(0, nodes.findIndex((n) => n.state === 'current'));
  const focusY = points[focusIndex]?.y;
  useEffect(() => {
    if (focusY !== undefined) onFocusY?.(focusY);
  }, [focusY, onFocusY]);

  const handleLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  return (
    <View style={{ width: '100%', height }} onLayout={handleLayout}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        {d ? <Path d={d} fill="none" stroke={DOT_YELLOW} strokeWidth={7} strokeDasharray="1 16" strokeLinecap="round" /> : null}
      </Svg>
      {nodes.map((node, i) => node.zone ? (
        <View key={`z-${node.key}`} pointerEvents="none" style={[styles.zone, { top: points[i].y + 42 }]}>
          <CartoonText size={14} color={theme.colors.ink} mode="simple">{node.zone.toUpperCase()}</CartoonText>
        </View>
      ) : null)}
      {nodes.map((node, i) => (
        <MapNodeView key={node.key} node={node} x={points[i].x} y={points[i].y} mapTheme={mapTheme} onPress={() => onPressNode(node)} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  nodeWrap: { position: 'absolute', alignItems: 'center' },
  node: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 5,
    borderBottomWidth: 11,
    borderColor: theme.colors.ink,
    overflow: 'visible',
  },
  planetRing: { position: 'absolute', width: '120%', height: '34%', borderRadius: 40, borderWidth: 4, borderColor: theme.colors.yellow, transform: [{ rotate: '-24deg' }], alignItems: 'flex-start', justifyContent: 'space-around', paddingHorizontal: 8 },
  craterOne: { width: 9, height: 7, borderRadius: 5, backgroundColor: 'rgba(27,27,47,0.28)' },
  craterTwo: { width: 6, height: 6, borderRadius: 4, backgroundColor: 'rgba(27,27,47,0.25)', alignSelf: 'flex-end' },
  modeNode: { alignItems: 'center', justifyContent: 'center' },
  playTag: {
    position: 'absolute',
    top: -22,
    zIndex: 2,
    backgroundColor: theme.colors.yellow,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 1,
  },
  caption: { textAlign: 'center', marginTop: 4 },
  zone: {
    position: 'absolute',
    alignSelf: 'center',
    left: '50%',
    marginLeft: -62,
    width: 124,
    alignItems: 'center',
    backgroundColor: theme.colors.lilac,
    borderWidth: 3,
    borderColor: theme.colors.ink,
    borderRadius: 14,
    paddingVertical: 3,
  },
});
