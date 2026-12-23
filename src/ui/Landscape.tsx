import React, { memo, useEffect, useRef } from 'react';
import { Animated, StyleSheet, AccessibilityInfo, AppState, Platform, View } from 'react-native';
import Svg, {
  Path,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  Circle,
  Rect,
  G,
} from 'react-native-svg';
import { sky } from '../preferences';
const colours = {
  sun: ['#8c83c3', '#f5976f', '#ffd080', '#ffec99', '#cc7862', '#964b62', '#562c51'],
  cloud: ['#716ba3', '#ac89b0', '#ffbd97', '#ffe193', '#ab7290', '#684b7e', '#422f60'],
  neutral: ['#746e9b', '#ac8aad', '#edb4a1', '#ffdfab', '#ab7290', '#684b7e', '#422f60'],
  rain: ['#3b4569', '#817fa8', '#b9acbd', '#ddd6fa', '#756692', '#574c7b', '#302848'],
  storm: ['#322e57', '#686696', '#b7a3c4', '#d4c9ff', '#7a6189', '#57416e', '#32234e'],
  snow: ['#677799', '#9eb3ce', '#f9ded8', '#fef6e6', '#948caa', '#635e88', '#403456'],
  fog: ['#776e89', '#afa2ae', '#efcbb6', '#ffe9c9', '#ad93a1', '#806687', '#52405d'],
  night: ['#211e43', '#514981', '#aa7997', '#fff2c7', '#655186', '#403461', '#281e44'],
};
function forest(y: number, rise: number, count: number, scale: number) {
  let d = 'M-10 325';
  for (let i = 0; i <= count; i++) {
    const x = (i * 530) / count - 10,
      base = y - rise * (x / 510) ** 2 + Math.sin(x / 47) * 6 + Math.sin(x / 19) * 2;
    const h = (0.3 + Math.pow(Math.sin(i * 152.72), 4)) * scale * (0.44 + x / 510);
    const w = h * 0.22;
    d +=
      ' L' +
      (x - w) +
      ' ' +
      base +
      ' l' +
      w * 0.55 +
      ' ' +
      -h * 0.36 +
      ' h' +
      -w * 0.26 +
      ' l' +
      w * 0.46 +
      ' ' +
      -h * 0.28 +
      ' h' +
      -w * 0.16 +
      ' L' +
      x +
      ' ' +
      (base - h) +
      ' l' +
      w * 0.42 +
      ' ' +
      h * 0.36 +
      ' h' +
      -w * 0.16 +
      ' l' +
      w * 0.46 +
      ' ' +
      h * 0.28 +
      ' h' +
      -w * 0.26 +
      ' l' +
      w * 0.55 +
      ' ' +
      h * 0.36;
  }
  return d + ' V330Z';
}
const treelines = [forest(281, 74, 134, 14), forest(304, 67, 85, 27), forest(320, 48, 38, 53)];
export const Landscape = memo(function Landscape({
  condition,
  night,
  active,
}: {
  condition?: string;
  night: boolean;
  active: boolean;
}) {
  const k = sky(condition),
    [top, mid, base, light, h1, h2, h3] = colours[night ? 'night' : k];
  const move = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!active) return;
    const loop = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(move, {
            toValue,
            duration: 9500,
            useNativeDriver: Platform.OS !== 'web',
            isInteraction: false,
          }),
        ),
      ),
    );
    let reduced = true,
      mounted = true;
    const sync = () =>
      mounted && !reduced && AppState.currentState !== 'background' ? loop.start() : loop.stop();
    const sub = AppState.addEventListener('change', sync);
    const change = (v: boolean) => {
      reduced = v;
      sync();
    };
    const acc = AccessibilityInfo.addEventListener('reduceMotionChanged', change);
    AccessibilityInfo.isReduceMotionEnabled()
      .then(change)
      .catch(() => {});
    return () => {
      mounted = false;
      loop.stop();
      sub.remove();
      acc.remove();
    };
  }, [active, move]);
  const clouds = k !== 'sun' && k !== 'neutral';
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 510 320"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="sky" x1="0%" x2="0%" y1="0%" y2="100%">
            <Stop offset={0} stopColor={top} />
            <Stop offset={0.39} stopColor={mid} />
            <Stop offset={0.65} stopColor={base} />
            <Stop offset="1" stopColor={h1} />
          </LinearGradient>
          <RadialGradient id="glow">
            <Stop offset={0} stopColor={light} stopOpacity={0.87} />
            <Stop offset="1" stopColor={light} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="510" height="320" fill="url(#sky)" />
        {night &&
          Array.from({ length: 34 }, (_, i) => (
            <Circle
              key={i}
              cx={(i * 127.6) % 520}
              cy={12 + ((i * 73.9) % 140)}
              r={i % 3 === 0 ? 1.35 : 0.68}
              fill="#fff"
              opacity={0.8}
            />
          ))}
        <Circle cx="398" cy="148" r="151" fill="url(#glow)" opacity={night ? 0.46 : 0.9} />
      </Svg>
      <View
        style={{
          position: 'absolute',
          right: '12%',
          top: '32%',
          width: '20%',
          aspectRatio: 1,
          maxWidth: 105,
          borderRadius: 150,
          backgroundColor: light,
          opacity: clouds ? 0.8 : 1,
        }}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            left: -24,
            right: -24,
            transform: [
              { translateX: move.interpolate({ inputRange: [0, 1], outputRange: [-12, 14] }) },
            ],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 510 320" preserveAspectRatio="none">
          <G opacity={clouds ? 0.64 : 0.23} fill={night ? '#8a81b8' : base}>
            <Path d="M259 144Q277 135 296 137Q311 128 335 132Q357 110 385 131Q403 129 413 136L450 141L383 144Z" />
            <Path d="M380 107Q408 102 421 93Q438 72 466 88Q485 60 510 65V107Z" opacity={0.8} />
            <Path d="M38 85Q73 68 111 78Q127 56 158 72L183 82Z" />
            {clouds && (
              <Path d="M216 173 Q265 164 287 168 Q312 150 351 160 Q399 130 432 158 Q480 118 532 145 V174Z" />
            )}
          </G>
          <Path
            d="M288 100q6 -1 9 4q2 -6 8 -6M310 85q4 0 6 3q2 -4 6 -4M322 110q5 -1 8 3q1 -5 7 -5"
            stroke={h3}
            strokeWidth="1.7"
            fill="none"
          />
        </Svg>
      </Animated.View>
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox="0 0 510 320"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id="shadow" x1="0%" x2="100%" y1="0%" y2="22%">
            <Stop offset={0} stopColor="#241831" stopOpacity={0.76} />
            <Stop offset={0.42} stopColor="#35213d" stopOpacity={0.48} />
            <Stop offset={0.79} stopColor="#37213d" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Path
          fill={h1}
          d="M0 166 L73 144L126 168 160 160 200 185 250 167 272 174 288 168 311 175 340 187 376 183 412 172 426 176 449 163 461 165 496 149 510 152 V320H0Z"
        />
        <Path
          fill={h2}
          opacity={0.7}
          d="M0 185Q60 170 124 200L210 179Q270 188 328 215 Q376 192 416 193 L474 176L510 182 V320H0Z"
        />
        <Path
          fill={h2}
          d="M0 210 L73 182 L109 184 145 171 201 201 233 207 270 226 322 232Q410 209 472 200L510 189V320H0Z"
        />
        <Path fill={h3} opacity={0.74} d="M0 166 Q87 192 156 206 Q215 218 324 263 L510 231V320H0Z" />
        <Path fill={h3} d={treelines[0]} />
        <Path fill="#302346" d={treelines[1]} />
        <Path fill="#211935" d={treelines[2]} />
        {k === 'rain' &&
          Array.from({ length: 39 }, (_, i) => (
            <Path
              key={i}
              d={'M' + ((i * 71) % 510) + ' ' + ((i * 39) % 207) + 'l-4 9'}
              stroke="#e2deff"
              strokeOpacity={0.38}
              strokeWidth="1.6"
            />
          ))}
        {k === 'snow' &&
          Array.from({ length: 54 }, (_, i) => (
            <Circle key={i} cx={(i * 53) % 510} cy={(i * 59) % 275} r="2" fill="#fff" opacity={0.7} />
          ))}
        <Rect width="510" height="320" fill="url(#shadow)" />
      </Svg>
    </View>
  );
});
