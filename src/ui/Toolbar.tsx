import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  Share,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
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
  Star,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { condition, formatTime, stationKey, temp, type Tab } from '../preferences';
import type { Station } from '../data';
import { T, styles as s, useUI, marine, gold } from './theme';

export const tabs = (hr: boolean) =>
  [
    ['weather', hr ? 'Vrijeme' : 'Weather', CloudSun],
    ['radar', 'Radar', Radar],
    ['locations', hr ? 'Lokacije' : 'Locations', MapPin],
    ['settings', hr ? 'Postavke' : 'Settings', Settings2],
  ] as const;

function Logo() {
  return (
    <View style={[s.row, { gap: 7 }]} accessibilityLabel="Rašo Weather">
      <Svg width={37} height={37} viewBox="11 10 104 104">
        <Circle cx="77" cy="51" r="20" fill={gold} />
        <Path
          d="M75 21v-5m21 12 3-4m6 22 5-1m-56-14-4-4"
          stroke={gold}
          strokeWidth="5.6"
          strokeLinecap="round"
        />
        <Path
          d="M18 78q-1-18 17-22Q48 29 73 54Q95 53 99 72C79 62 68 69 55 74Q34 83 18 78Z"
          fill="#fff"
        />
        <Path d="M22 86C56 94 77 57 108 84C77 77 57 111 22 86Z" fill="#80dfff" />
        <Path d="M47 103C66 100 79 82 96 92C81 92 70 111 47 103Z" fill="#29a9ff" />
      </Svg>
      <T color="#fff" size={22} bold maxFontSizeMultiplier={1.1} style={{ letterSpacing: -0.85 }}>
        Rašo{' '}
        <T regular size={22} color="#c6eaff" maxFontSizeMultiplier={1.1}>
          Weather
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
      style={({ pressed }) => [
        s.action,
        { backgroundColor: pressed ? '#ffffff26' : 'transparent' },
      ]}
    >
      <Icon color="#fff" size={23} strokeWidth={1.9} />
    </Pressable>
  );
}
export function ShareReading({ st }: { st: Station }) {
  const { p, hr, c } = useUI();
  const [dialog, open] = useState(false);
  const title = 'Rašo Weather · ' + st.name;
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
            <T color={c.muted}>
              {hr ? 'Označi i kopiraj mjerenje' : 'Select and copy the observation'}
            </T>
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
  stations,
  choose,
  collapsed,
  loading,
  refresh,
}: {
  tab: Tab;
  go: (tab: Tab) => void;
  st?: Station;
  stations?: Station[];
  choose: (key: string) => void;
  collapsed: boolean;
  loading: boolean;
  refresh?: () => void;
}) {
  const { c, hr, wide, p } = useUI();
  const [menu, show] = useState(false);
  const { top } = useSafeAreaInsets();
  const home = tab === 'weather';
  const compact = collapsed && home && st;
  const options = tabs(hr);
  const favourites =
    menu && stations
      ? p.favourites
          .map((key) => stations.find((site) => stationKey(site) === key))
          .filter((site): site is Station => !!site)
      : [];
  return (
    <>
      <View
        style={{
          backgroundColor: marine,
          paddingTop: top,
          borderBottomWidth: 0,
          borderBottomColor: gold,
          overflow: 'hidden',
        }}
      >
        <View
          style={[
            s.between,
            {
              paddingHorizontal: wide ? 18 : 8,
              maxWidth: 1090,
              alignSelf: 'center',
              height: 58,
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
            <ScrollView
              contentContainerStyle={{ paddingBottom: 30 }}
              showsVerticalScrollIndicator={false}
            >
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
              {!!favourites.length && (
                <View style={{ backgroundColor: c.raised, padding: 16, gap: 5 }}>
                  <View style={s.row}>
                    <Star size={16} color={c.accent} fill={c.accent} />
                    <T bold size={15}>
                      {hr ? 'Omiljene postaje' : 'Favourite stations'}
                    </T>
                  </View>
                  {favourites.map((site) => (
                    <Pressable
                      key={stationKey(site)}
                      accessibilityRole="button"
                      testID={'quick-' + stationKey(site)}
                      style={[s.between, { paddingVertical: 8, minHeight: 52 }]}
                      onPress={() => {
                        show(false);
                        if (stationKey(site) !== p.selected) choose(stationKey(site));
                      }}
                    >
                      <View style={s.flex}>
                        <T
                          color={stationKey(site) === p.selected ? c.primary : c.ink}
                          numberOfLines={2}
                        >
                          {site.name}
                        </T>
                        <T size={11} color={site.stale ? c.accent : c.muted}>
                          {site.stale ? (hr ? 'Zastarjelo · ' : 'Outdated · ') : ''}
                          {formatTime(site.at)}
                        </T>
                      </View>
                      <T bold size={16}>
                        {temp(site.temp, p, 1)}
                      </T>
                    </Pressable>
                  ))}
                </View>
              )}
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
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
