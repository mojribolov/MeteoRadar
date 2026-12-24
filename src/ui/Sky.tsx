import React, { memo, useEffect, useRef } from 'react';
import { Animated, AppState, Platform, StyleSheet, AccessibilityInfo, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle, G } from 'react-native-svg';
import { sky } from '../preferences';
import { forecastCondition } from '../data/conditions';

export const WeatherIcon = memo(function WeatherIcon({
  desc,
  code,
  night = false,
  size = 44,
}: {
  desc?: string;
  code?: number;
  night?: boolean;
  size?: number;
}) {
  const value = (desc || forecastCondition(code, 'hr') || '').toLowerCase();
  const kind = sky(value);
  const partly = /malo obla|pretežno vedro|djelomi|umjereno obla|svijetla naobla/.test(value);
  const celestial = partly || kind === 'sun' || !!(code && code >= 12 && code <= 25);
  const cloud = partly || kind !== 'sun';
  if (kind === 'neutral' && !partly)
    return (
      <View style={{ width: size, height: size * 0.82, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size * 0.45} height={size * 0.45} viewBox="0 0 20 20">
          <Path d="M4 10h12" stroke="#99b7c8" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      </View>
    );
  return (
    <Svg width={size} height={size * 0.82} viewBox="0 0 64 52">
      {celestial && (
        <G transform={cloud ? 'translate(43 18)' : 'translate(32 26) scale(1.38)'}>
          {night ? (
            <>
              <Path d="M-5-15A16 16 0 1 1-15 9Q5 10 1-6Q0-11-5-15" fill="#ffdd70" />
              <Path d="M-12-10l1 3 3 1-3 1-1 3-1-3-3-1 3-1Z" fill="#ffeaad" />
            </>
          ) : (
            <>
              <Path
                d="M0-17v3M0 14v3M-17 0h3M14 0h3M12-12l-2 2M-12 12l2-2M-12-12l2 2M10 10l2 2"
                stroke="#ffcb23"
                strokeWidth="3.1"
                strokeLinecap="round"
              />
              <Circle r="11.5" fill="#ffc52c" />
              <Circle r="9" cx="-1" cy="-1" fill="#ffda3b" />
            </>
          )}
        </G>
      )}
      {cloud && (
        <G transform={celestial ? 'translate(-4 7) scale(.92)' : 'translate(0 -1)'}>
          <Path
            d="M14 37a10 10 0 0 1 0-20A15 15 0 0 1 43 18a10 10 0 1 1 3 19Z"
            fill={kind === 'storm' ? '#84a4bf' : '#afc9df'}
          />
          <Path
            d="M13 35a8.5 8.5 0 1 1 2-17A14 14 0 0 1 42 21a9 9 0 1 1 5 14Z"
            fill={kind === 'storm' ? '#dce7f0' : '#f6fbff'}
          />
          <Path d="M11 35q4-6 10-4q8-11 19-4q10-2 14 4q-3 5-9 5H14Z" fill="#d0dfec" />
        </G>
      )}
      {kind === 'rain' && (
        <Path
          d="M19 41l-3 6M31 42l-3 7M43 41l-3 6"
          stroke="#49bcff"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
      )}
      {kind === 'storm' && <Path d="M30 28h10l-7 9h6L24 52l5-12h-7Z" fill="#ffbd21" />}
      {kind === 'snow' &&
        [18, 31, 44].map((x) => (
          <Path
            key={x}
            d={`M${x} 41v9m-4-7 8 5m0-5-8 5`}
            stroke="#77ccfa"
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
      {kind === 'fog' && (
        <Path d="M9 42h35M20 49h32" stroke="#9ac8de" strokeWidth="3" strokeLinecap="round" />
      )}
    </Svg>
  );
});

const stars = Array.from({ length: 60 }, (_, i) => (
  <Circle
    key={i}
    cx={(i * 127 + 13) % 403}
    cy={(i * i * 73 + 17) % 342}
    r={i % 8 ? 0.8 : 1.55}
    opacity={0.13 + (i % 7) * 0.066}
    fill="#e1faff"
  />
));
const streaks = Array.from({ length: 32 }, (_, i) => (
  <Path key={i} d={`M${(i * 37) % 406} ${(i * i * 17) % 310}l-4 12`} stroke="#bfe7ff" opacity={0.17} />
));
export const Sky = memo(function Sky({ night, desc }: { night: boolean; desc?: string }) {
  const kind = sky(desc?.toLowerCase()),
    rain = kind === 'rain' || kind === 'storm';
  const move = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence(
        [1, 0].map((toValue) =>
          Animated.timing(move, {
            toValue,
            duration: 6400,
            useNativeDriver: Platform.OS !== 'web',
            isInteraction: false,
          }),
        ),
      ),
    );
    let reduced = true,
      live = true;
    function sync() {
      if (live && !reduced && AppState.currentState !== 'background') animation.start();
      else animation.stop();
    }
    function set(value: boolean) {
      reduced = value;
      sync();
    }
    void AccessibilityInfo.isReduceMotionEnabled()
      .then(set)
      .catch(() => {});
    const preference = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    const active = AppState.addEventListener('change', sync);
    return () => {
      live = false;
      preference.remove();
      active.remove();
      animation.stop();
    };
  }, [move]);
  const start = night ? '#081d37' : rain ? '#18324b' : kind === 'sun' ? '#0c5682' : '#163b60';
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={[start, night ? '#123453' : rain ? '#254760' : '#175478', '#123952']}
        locations={[0, 0.58, 1]}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: move.interpolate({ inputRange: [0, 1], outputRange: [0.58, 1] }),
            transform: [{ translateX: move.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }],
          },
        ]}
      >
        <Svg width="100%" height="100%" viewBox="0 0 390 435" preserveAspectRatio="none">
          {rain ? streaks : night || kind === 'snow' ? stars : null}
          <Path d="M-10 217C179 238 150 56 410 43L410 0H-10Z" fill="#83d8ff" opacity={0.036} />
          <Path d="M-10 245C179 247 150 84 410 71L410 0H-10Z" fill="#83d8ff" opacity={0.032} />
        </Svg>
      </Animated.View>
    </View>
  );
});
