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
      <View
        style={{ width: size, height: size * 0.82, alignItems: 'center', justifyContent: 'center' }}
      >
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
  <Path
    key={i}
    d={`M${(i * 37) % 406} ${(i * i * 17) % 310}l-4 12`}
    stroke="#bfe7ff"
    opacity={0.17}
  />
));
const pines = Array.from({ length: 36 }, (_, i) => {
  const right = i > 15;
  const x = right ? 326 + (i - 16) * 4 : i * 4 - 2;
  const h = 12 + ((i * 13) % 18) + (right ? i - 16 : 14 - i);
  const y = right ? 75 - (i - 16) * 1.3 : 65 + i * 1.6;
  return (
    <Path
      key={i}
      transform={`translate(${x} ${y}) scale(${h / 30})`}
      d="M0-30l-4 12h2l-5 9h3l-5 10H9L4-9H7L2-18H4Z"
      fill="#0b263e"
    />
  );
});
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
  const cloudy = kind === 'cloud' || kind === 'fog';
  const twilight = night ? '#0d2147' : rain ? '#244668' : cloudy ? '#23537b' : '#0a609f';
  const glow = night ? '#294d73' : rain ? '#8bb2c8' : cloudy ? '#add3e1' : '#7be1fb';
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={['#0a1c32', twilight, glow, '#123354']}
        locations={[0, 0.28, 0.74, 1]}
      />
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: move.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }),
            transform: [
              { translateX: move.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) },
            ],
          },
        ]}
      >
        <Svg width="106%" height="100%" viewBox="0 0 414 300" preserveAspectRatio="none">
          {night && !rain && !cloudy && stars}
          <G fill="#ecf7ff" opacity={rain || cloudy ? 0.21 : 0.12}>
            <Path d="M92 117q11-10 43-9q16-14 40-7q13-19 44-12q24-18 50-7q21-13 39 5l103 8v22Z" />
            <Path d="M55 150q10-6 28-5q15-9 43-5q40-5 72 3l44 7Z" />
            <Path d="M296 57q30-2 35-10q23-3 32 0q28-16 56-7v19Z" />
            <Path d="M160 177q25-12 71-9q32-8 61-2q29-8 56 1q26-7 71-2v11Z" />
          </G>
          {rain ? streaks : kind === 'snow' ? stars : null}
        </Svg>
      </Animated.View>
      <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 123 }}>
        <Svg width="100%" height="100%" viewBox="0 0 400 123" preserveAspectRatio="none">
          <Path
            d="M0 57L31 48L78 62L125 41L161 52L193 40L216 35L235 23L248 30L277 8L289 13L301 6L345 36L375 19L400 26V128H0Z"
            fill={night ? '#355782' : '#779bb1'}
          />
          <Path
            d="M254 26L277 8L289 13L301 6L327 24L304 15L298 26L294 17L284 24L276 14Z"
            fill="#e1f4ff"
            opacity={night ? 0.33 : 0.66}
          />
          <Path
            d="M0 55L71 33L87 29L123 47L156 56L173 51L194 56L252 38L264 41L289 32L307 39L323 36L353 44L400 29V128H0Z"
            fill="#345e80"
          />
          <Path
            d="M0 43Q29 36 66 44L118 66Q166 81 206 63L255 51Q276 48 321 27L345 24L370 13L400 9V128H0Z"
            fill="#254965"
          />
          <Path d="M0 78Q45 57 108 69T203 71Q278 64 312 55T400 42V128H0Z" fill="#74a7bc" />
          <Path
            d="M119 77L234 73L170 79M245 66l41-4-16 4M192 86l57-6-21 6"
            fill="#e2f5fa"
            opacity={0.75}
          />
          <Path
            d="M0 24Q49 50 91 61L166 76L109 78L79 88L0 105M400 27Q362 44 311 60L258 77L301 79L400 84"
            fill="#11354f"
          />
          <Path d="M0 56Q48 62 100 87L169 96L240 90L290 76Q330 60 400 48V125H0Z" fill="#0b263e" />
          {pines}
        </Svg>
      </View>
      <LinearGradient
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0.45 }}
        end={{ x: 1, y: 0.55 }}
        colors={['#092344d9', '#09234490', '#09234410', 'transparent']}
        locations={[0, 0.32, 0.65, 1]}
      />
      <LinearGradient
        style={StyleSheet.absoluteFill}
        colors={['transparent', '#0a1c3277', '#0a1c32']}
        locations={[0.64, 0.8, 1]}
      />
    </View>
  );
});
