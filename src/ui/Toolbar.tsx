import React, { useState } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ArrowLeft,
  ChevronRight,
  CloudSun,
  MapPin,
  Menu,
  Radar,
  RefreshCw,
  Search,
  Settings2,
  Share2,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, { Path, Circle, G } from 'react-native-svg';
import { condition, formatTime, temp, type Tab } from '../preferences';
import type { Station } from '../data';
import { T, styles as s, useUI, marine, gold } from './theme';

export const tabs = (hr: boolean) =>
  [
    ['weather', hr ? 'Vrijeme' : 'Weather', CloudSun],
    ['radar', 'Radar', Radar],
    ['locations', hr ? 'Lokacije' : 'Locations', MapPin],
    ['settings', hr ? 'Postavke' : 'Settings', Settings2],
  ] as const;

function Contours({ x, y, angle }: { x: number; y: number; angle: number }) {
  return (
    <G transform={`translate(${x} ${y}) rotate(${angle})`}>
      {Array.from({ length: 10 }, (_, i) => {
        const k = 0.48 + i * 0.34;
        return (
          <Path
            key={i}
            transform={`scale(${k})`}
            strokeWidth={0.85 / k}
            d="M-25 -9C-21 -23 -9 -27 4 -19C14 -12 29 -15 30 -1C32 12 16 15 8 19C-2 26 -18 23 -20 11C-22 1 -29 -1 -25 -9Z"
          />
        );
      })}
    </G>
  );
}
function Topography() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 412 88" preserveAspectRatio="xMidYMid slice">
        <G stroke="#9bdffd" fill="none" strokeWidth={0.85} opacity={0.17}>
          <Contours x={40} y={17} angle={-12} />
          <Contours x={233} y={114} angle={-24} />
          <Contours x={386} y={-11} angle={-43} />
        </G>
      </Svg>
    </View>
  );
}
function Logo() {
  return (
    <View style={[s.row, { gap: 6 }]}>
      <Svg width={29} height={29} viewBox="0 0 32 32">
        <Path
          d="M17 2a14 14 0 1 0 13 13M16 8a8 8 0 1 0 8 8"
          stroke="#fff"
          strokeWidth={2.2}
          strokeLinecap="round"
          fill="none"
        />
        <Path d="M16 16L26 5" stroke={gold} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx="16" cy="16" r="3" fill={gold} />
        <Circle cx="26" cy="5" r="3.1" fill={gold} />
      </Svg>
      <T color="#fff" size={23} maxFontSizeMultiplier={1.18} regular style={{ letterSpacing: -1 }}>
        Meteo
        <T size={23} color="#fff">
          Radar
        </T>
      </T>
    </View>
  );
}
function Tool({ Icon, label, press }: { Icon: LucideIcon; label: string; press: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={press}
      style={({ pressed }) => [s.action, { backgroundColor: pressed ? '#ffffff26' : 'transparent' }]}
    >
      <Icon color="#fff" size={23} strokeWidth={1.9} />
    </Pressable>
  );
}
export function ShareReading({ st }: { st: Station }) {
  const { p, hr, c } = useUI();
  const [dialog, open] = useState(false);
  const title = 'MeteoRadar · ' + st.name;
  const message =
    title +
    '\n' +
    [
      st.temp == null ? null : temp(st.temp, p, 1) + p.unit.slice(-1),
      st.condition ? condition(st.condition, p.lang) : null,
    ]
      .filter(Boolean)
      .join(' · ') +
    '\n' +
    (st.stale ? (hr ? 'Zastarjelo · ' : 'Outdated · ') : '') +
    formatTime(st.at) +
    ' · Izvor: DHMZ · meteo.hr';
  async function share() {
    try {
      if (Platform.OS !== 'web') await Share.share({ title, message });
      else if (navigator.share) await navigator.share({ title, text: message });
      else open(true);
    } catch (error) {
      if ((error as Error).name !== 'AbortError') open(true);
    }
  }
  return (
    <>
      <Tool
        Icon={Share2}
        label={hr ? 'Podijeli mjerenje' : 'Share observation'}
        press={() => void share()}
      />
      <Modal transparent visible={dialog} onRequestClose={() => open(false)} animationType="fade">
        <View style={[s.center, s.flex, { backgroundColor: '#001526aa', padding: 22 }]}>
          <View
            style={{
              backgroundColor: c.card,
              padding: 19,
              borderRadius: 14,
              gap: 12,
              width: '100%',
              maxWidth: 380,
            }}
          >
            <T color={c.muted}>{hr ? 'Označi i kopiraj mjerenje' : 'Select and copy the observation'}</T>
            <T selectable size={16} style={{ lineHeight: 25 }}>
              {message}
            </T>
            <Pressable
              onPress={() => open(false)}
              style={[s.tap, { alignSelf: 'flex-end' }]}
              accessibilityRole="button"
            >
              <T color={c.primary} bold>
                {hr ? 'Zatvori' : 'Close'}
              </T>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
export function Toolbar({
  tab,
  go,
  st,
  collapsed,
  loading,
  refresh,
}: {
  tab: Tab;
  go: (tab: Tab) => void;
  st?: Station;
  collapsed: boolean;
  loading: boolean;
  refresh?: () => void;
}) {
  const { c, hr, wide } = useUI();
  const [menu, show] = useState(false);
  const { top } = useSafeAreaInsets();
  const home = tab === 'weather';
  const compact = collapsed && home && st;
  const options = tabs(hr);
  return (
    <>
      <View
        style={{
          backgroundColor: marine,
          paddingTop: top,
          borderBottomWidth: 1.6,
          borderBottomColor: gold,
          overflow: 'hidden',
        }}
      >
        <Topography />
        <View
          style={[
            s.between,
            {
              paddingHorizontal: wide ? 18 : 8,
              maxWidth: 1090,
              alignSelf: 'center',
              height: 61,
              width: '100%',
            },
          ]}
        >
          <Tool
            Icon={home ? Menu : ArrowLeft}
            label={home ? (hr ? 'Izbornik' : 'Menu') : hr ? 'Natrag' : 'Back'}
            press={() => (home ? show(true) : go('weather'))}
          />
          {compact ? (
            <Pressable
              onPress={() => go('locations')}
              accessibilityRole="button"
              style={[s.row, s.flex, { justifyContent: 'center', gap: 6, minHeight: 44 }]}
            >
              <MapPin size={17} color={gold} />
              <T size={19} color="#fff" style={{ flexShrink: 1 }} numberOfLines={1}>
                {st.name}
              </T>
            </Pressable>
          ) : home ? (
            <Logo />
          ) : (
            <T size={21} color="white">
              {options.find((it) => it[0] === tab)?.[1]}
            </T>
          )}
          {compact ? (
            <ShareReading st={st} />
          ) : home ? (
            <Tool
              Icon={Search}
              label={hr ? 'Pretraži postaje' : 'Search stations'}
              press={() => go('locations')}
            />
          ) : refresh && tab !== 'radar' ? (
            loading ? (
              <ActivityIndicator color="white" style={s.action} />
            ) : (
              <Tool Icon={RefreshCw} label={hr ? 'Osvježi' : 'Refresh'} press={refresh} />
            )
          ) : (
            <View style={s.action} />
          )}
        </View>
      </View>
      <Modal
        visible={menu}
        transparent
        statusBarTranslucent
        onRequestClose={() => show(false)}
        animationType="fade"
      >
        <View style={[s.flex, { backgroundColor: '#001a2cb0' }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => show(false)}
            accessibilityLabel={hr ? 'Zatvori izbornik' : 'Close menu'}
          />
          <View style={[s.flex, { backgroundColor: c.card, width: '82%', maxWidth: 335 }]}>
            <SafeAreaView edges={['top']} style={{ backgroundColor: marine }}>
              <View style={[s.between, { height: 70, paddingHorizontal: 14 }]}>
                <Logo />
                <Tool Icon={X} press={() => show(false)} label={hr ? 'Zatvori' : 'Close'} />
              </View>
            </SafeAreaView>
            {options.map(([id, text, Icon]) => (
              <Pressable
                accessibilityRole="button"
                key={id}
                onPress={() => {
                  show(false);
                  go(id);
                }}
                style={[
                  s.row,
                  {
                    paddingHorizontal: 18,
                    minHeight: 58,
                    borderBottomColor: c.line,
                    borderBottomWidth: 1,
                  },
                ]}
              >
                <Icon color={c.primary} size={21} />
                <T size={16} style={s.flex}>
                  {text}
                </T>
                <ChevronRight size={16} color={c.muted} />
              </Pressable>
            ))}
            {!!refresh && (
              <Pressable
                accessibilityRole="button"
                disabled={loading}
                onPress={() => {
                  show(false);
                  refresh();
                }}
                style={[s.row, { padding: 18 }]}
              >
                <RefreshCw size={18} color={c.primary} />
                <T size={15}>{hr ? 'Osvježi podatke' : 'Refresh data'}</T>
              </Pressable>
            )}
            <T color={c.muted} size={12} style={{ padding: 18 }}>
              Izvor: DHMZ · meteo.hr
            </T>
          </View>
        </View>
      </Modal>
    </>
  );
}
