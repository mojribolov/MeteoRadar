import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
  useColorScheme,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import {
  CloudSun,
  MapPin,
  Radar,
  RefreshCw,
  Settings2,
  Star,
  WifiOff,
  TriangleAlert,
} from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { Weather, cachedWeather, loadWeather, nearestStation } from './src/data';
import { deepLink, initial, getPrefs, stationKey, Preferences, Tab } from './src/preferences';
import { Action, Card, T, Theme, dark, light, styles as s } from './src/ui/theme';
import { WeatherView } from './src/ui/WeatherView';
import { RadarView } from './src/ui/RadarView';
import { Locations, Settings } from './src/ui/Options';

const PREFS = 'preferences-v1';
const archive = (globalThis as typeof globalThis & { __MR_ARCHIVE__?: string }).__MR_ARCHIVE__;
function Mark() {
  return (
    <Svg width={35} height={35} viewBox="19 23 91 79">
      <Circle cx="69" cy="50" r="23" fill="#ffbf5b" />
      <Path d="M22 64 Q41 48 65 69 Q41 65 22 83Z" fill="#bba9fa" />
      <Path d="M36 89 Q68 66 106 60 Q96 92 64 96Z" fill="#9075dd" />
    </Svg>
  );
}
function Shell() {
  const [fonts] = useFonts({
    Book: require('@expo-google-fonts/manrope/400Regular/Manrope_400Regular.ttf'),
    Medium: require('@expo-google-fonts/manrope/600SemiBold/Manrope_600SemiBold.ttf'),
    Strong: require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'),
  });
  const [p, setP] = useState(initial),
    [ready, readySet] = useState(false);
  const [data, setData] = useState<Weather>(),
    [tab, go] = useState<Tab>('weather');
  const [loading, setLoading] = useState(true),
    [looking, setLooking] = useState(false),
    [error, setError] = useState<'gps' | 'far' | 'network'>();
  const [online, setOnline] = useState(
    Boolean(archive) || Platform.OS !== 'web' || globalThis.navigator?.onLine !== false,
  );
  const gpsRef = useRef(0),
    lastGPS = useRef(0);
  const { width } = useWindowDimensions(),
    system = useColorScheme();
  const wide = width >= 820,
    hr = p.lang === 'hr';
  const dim = p.theme === 'dark' || (p.theme === 'auto' && system === 'dark'),
    c = dim ? dark : light;
  const st = data?.stations.find((v) => stationKey(v) === p.selected);
  const fav = p.favourites.includes(p.selected);
  const torn = !!data?.failed.length;
  const update = useCallback((patch: Partial<Preferences>) => setP((old) => ({ ...old, ...patch })), []);
  function star(id: string) {
    update({
      favourites: p.favourites.includes(id)
        ? p.favourites.filter((key) => key !== id)
        : [...p.favourites, id],
    });
  }
  const disableGPS = useCallback(() => {
    gpsRef.current++;
    setLooking(false);
    update({ gps: false });
    setError(undefined);
  }, [update]);
  const choose = useCallback(
    (id: string) => {
      disableGPS();
      update({ selected: id });
      go('weather');
    },
    [disableGPS, update],
  );
  const refresh = useCallback(async (force = false) => {
    setLoading(true);
    setError((e) => (e === 'network' ? undefined : e));
    try {
      setData(await loadWeather(force, setData));
    } catch {
      setError('network');
    } finally {
      setLoading(false);
    }
  }, []);
  const locate = useCallback(
    async (user: boolean) => {
      const seq = ++gpsRef.current;
      setLooking(true);
      setError(undefined);
      lastGPS.current = Date.now();
      let timeout: ReturnType<typeof setTimeout> | undefined;
      try {
        const permission = await (user
          ? Location.requestForegroundPermissionsAsync()
          : Location.getForegroundPermissionsAsync());
        if (!permission.granted) throw Error('Permission');
        const pos = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, reject) => {
            timeout = setTimeout(() => reject(Error('Timeout')), 15000);
          }),
        ]);
        if (seq !== gpsRef.current) return;
        const available = await cachedWeather();
        if (seq !== gpsRef.current) return;
        if (!available.stations.some((v) => !v.eu)) {
          setError('network');
          update({ gps: false });
          return;
        }
        const nearest = nearestStation(available.stations, pos.coords.latitude, pos.coords.longitude);
        if (!nearest) {
          setError('far');
          update({ gps: false });
          if (!user) go('locations');
          return;
        }
        update({ selected: stationKey(nearest), gps: true });
        if (user) go('weather');
      } catch {
        if (seq === gpsRef.current) {
          setError('gps');
          update({ gps: false });
        }
      } finally {
        clearTimeout(timeout);
        if (seq === gpsRef.current) setLooking(false);
      }
    },
    [update],
  );

  useEffect(() => {
    let live = true;
    function handle(url: string) {
      const intent = deepLink(url);
      if (intent?.station) choose(intent.station);
      if (intent) go(intent.tab);
    }
    const sub = Linking.addEventListener('url', (event) => handle(event.url));
    void (async () => {
      try {
        const [raw, url] = await Promise.all([
          AsyncStorage.getItem(PREFS).catch(() => null),
          Linking.getInitialURL().catch(() => null),
        ]);
        if (!live) return;
        setP(getPrefs(raw));
        if (url) handle(url);
      } catch {
        /* reset invalid preferences */
      }
      if (!live) return;
      readySet(true);
      const old = await cachedWeather();
      if (!live) return;
      if (old.stations.length) setData(old);
      await refresh();
    })();
    return () => {
      live = false;
      sub.remove();
    };
  }, [refresh, choose]);
  useEffect(() => {
    if (ready) void AsyncStorage.setItem(PREFS, JSON.stringify(p)).catch(() => {});
  }, [p, ready]);
  useEffect(() => {
    if (Platform.OS === 'android')
      void NavigationBar.setVisibilityAsync(p.immersive ? 'hidden' : 'visible').catch(() => {});
  }, [p.immersive]);
  useEffect(() => {
    if (!ready) return;
    const run = () => {
      if (AppState.currentState !== 'background' && !archive) {
        void refresh();
        if (p.gps && Date.now() - lastGPS.current > 1800000) void locate(false);
      }
    };
    const timer = setInterval(run, 300000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (tab === 'weather') return false;
      go('weather');
      return true;
    });
    const offline = () => setOnline(false);
    const restore = () => {
      setOnline(true);
      void refresh(true);
    };
    if (!archive && Platform.OS === 'web') {
      window.addEventListener('offline', offline);
      window.addEventListener('online', restore);
    }
    return () => {
      clearInterval(timer);
      sub.remove();
      back.remove();
      if (!archive && Platform.OS === 'web') {
        window.removeEventListener('offline', offline);
        window.removeEventListener('online', restore);
      }
    };
  }, [ready, p.gps, tab, refresh, locate]);
  useEffect(() => {
    if (ready && p.gps && !lastGPS.current && data?.stations.some((v) => !v.eu)) void locate(false);
  }, [ready, p.gps, data, locate]);

  const message =
    error === 'gps'
      ? hr
        ? 'Lokacija nije dostupna. Provjeri dopuštenje i GPS ili odaberi postaju ručno.'
        : 'Location unavailable. Check GPS and permission or select a station.'
      : error === 'far'
        ? hr
          ? 'Nema hrvatske postaje unutar 100 km. Odaberi grad ručno.'
          : 'No Croatian station within 100 km. Select a city manually.'
        : error === 'network' || !online || (torn && data?.cached && !loading)
          ? !data?.stations.length
            ? hr
              ? 'Nema veze s izvorom. Za prvo preuzimanje potreban je internet.'
              : 'Source unreachable. The first download requires internet access.'
            : hr
              ? 'Nema veze s izvorom. Prikazani su samo spremljeni podaci.'
              : 'Source unreachable. Only saved data is shown.'
          : torn && !loading
            ? hr
              ? 'Dio podataka nije osvježen. Provjeri izvore u postavkama.'
              : 'Some data could not be refreshed. See Settings.'
            : null;
  const tabs = [
    ['weather', hr ? 'Vrijeme' : 'Weather', CloudSun],
    ['radar', 'Radar', Radar],
    ['locations', hr ? 'Lokacije' : 'Locations', MapPin],
    ['settings', hr ? 'Postavke' : 'Settings', Settings2],
  ] as const;
  const maxWidth = wide && tab === 'weather' ? 1060 : tab === 'radar' ? 756 : 620;
  return (
    <Theme.Provider value={{ p, hr, c, fonts, wide }}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={dim ? 'light' : 'dark'} hidden={p.immersive} />
        <View
          style={[
            s.between,
            {
              paddingHorizontal: wide ? 26 : 18,
              alignSelf: 'center',
              maxWidth,
              width: '100%',
              paddingVertical: wide ? 16 : 9,
            },
          ]}
        >
          <View style={s.row}>
            <Mark />
            <T bold size={21} style={{ letterSpacing: -0.85 }}>
              MeteoRadar
            </T>
          </View>
          <View style={s.row}>
            {tab === 'weather' && st && (
              <Action
                Icon={Star}
                on={fav}
                label={
                  fav
                    ? hr
                      ? 'Ukloni iz omiljenih'
                      : 'Remove favourite'
                    : hr
                      ? 'Dodaj u omiljene'
                      : 'Add favourite'
                }
                onPress={() => star(p.selected)}
              />
            )}
            {!archive &&
              tab !== 'radar' &&
              (loading ? (
                <ActivityIndicator color={c.purple} style={{ width: 44, height: 44 }} />
              ) : (
                <Action
                  Icon={RefreshCw}
                  label={hr ? 'Osvježi' : 'Refresh'}
                  onPress={() => void refresh(true)}
                />
              ))}
          </View>
        </View>
        <ScrollView
          key={tab}
          style={s.flex}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            !archive && tab === 'weather' ? (
              <RefreshControl
                refreshing={loading && !!st}
                onRefresh={() => void refresh(true)}
                tintColor={c.purple}
              />
            ) : undefined
          }
        >
          <View
            style={[
              s.stack,
              {
                maxWidth,
                width: '100%',
                alignSelf: 'center',
                paddingHorizontal: wide ? 26 : 16,
                paddingTop: 6,
                paddingBottom: 24,
              },
            ]}
          >
            {!!archive && (
              <T size={12} color={c.accent} style={{ textAlign: 'center' }}>
                {hr ? 'Arhivski prikaz · ' : 'Archived preview · '}
                {archive}
              </T>
            )}
            {message && tab !== 'radar' && (
              <View style={[s.row, { backgroundColor: c.warn, padding: 12, borderRadius: 15 }]}>
                <TriangleAlert color={c.accent} size={19} />
                <T size={13} color={c.accent} style={s.flex}>
                  {message}
                </T>
              </View>
            )}
            {tab === 'weather' &&
              (st && data ? (
                <WeatherView pending={loading} st={st} data={data} go={go} />
              ) : loading ? (
                <View style={[s.center, { gap: 14, minHeight: 320 }]}>
                  <ActivityIndicator color={c.purple} size="large" />
                  <T>{hr ? 'Dohvaćam mjerenja DHMZ-a…' : 'Loading DHMZ observations…'}</T>
                </View>
              ) : (
                <Card>
                  <WifiOff color={c.purple} size={30} />
                  <T bold size={20}>
                    {hr ? 'Mjerenja nisu dostupna' : 'Readings unavailable'}
                  </T>
                  <T color={c.muted}>
                    {p.selected.replace(/^eu\//, '')} ·{' '}
                    {hr
                      ? 'Pokušaj ponovno ili odaberi drugu postaju.'
                      : 'Try again or select another station.'}
                  </T>
                  <View style={s.between}>
                    <Pressable style={s.tap} onPress={() => void refresh(true)}>
                      <T bold color={c.purple}>
                        {hr ? 'Pokušaj ponovno' : 'Try again'}
                      </T>
                    </Pressable>
                    <Pressable style={s.tap} onPress={() => go('locations')}>
                      <T bold color={c.purple}>
                        {hr ? 'Odaberi postaju' : 'Select station'}
                      </T>
                    </Pressable>
                  </View>
                </Card>
              ))}
            {tab === 'radar' && <RadarView />}
            {tab === 'locations' && (
              <Locations
                stations={data?.stations ?? []}
                choose={choose}
                star={star}
                looking={looking}
                locate={() => void locate(true)}
              />
            )}
            {tab === 'settings' && (
              <Settings
                update={update}
                locate={() => void locate(true)}
                clear={disableGPS}
                failed={data?.failed ?? []}
              />
            )}
            {tab !== 'radar' && tab !== 'settings' && (
              <T size={12} color={c.muted} style={{ textAlign: 'center', marginTop: 4 }}>
                Izvor: DHMZ · meteo.hr
              </T>
            )}
          </View>
        </ScrollView>
        <View style={{ backgroundColor: c.card, borderTopWidth: 1, borderTopColor: c.line }}>
          <View
            style={{
              flexDirection: 'row',
              alignSelf: 'center',
              width: '100%',
              maxWidth: wide ? 620 : 540,
              paddingVertical: 6,
            }}
          >
            {tabs.map(([id, label, Icon]) => {
              const active = tab === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => go(id)}
                  style={({ pressed }) => [
                    s.center,
                    s.flex,
                    { gap: 2, minHeight: 58, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <View
                    style={[
                      s.center,
                      {
                        borderRadius: 18,
                        backgroundColor: active ? c.raised : 'transparent',
                        paddingHorizontal: 16,
                        paddingVertical: 5,
                      },
                    ]}
                  >
                    <Icon
                      color={active ? c.purple : c.muted}
                      size={22}
                      strokeWidth={active ? 2.3 : 1.75}
                    />
                  </View>
                  <T size={11} bold={active} color={active ? c.purple : c.muted}>
                    {label}
                  </T>
                </Pressable>
              );
            })}
          </View>
        </View>
      </SafeAreaView>
    </Theme.Provider>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  );
}
