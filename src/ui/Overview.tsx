import React, { useState, useRef, useMemo } from 'react';
import {
  ActivityIndicator,
  View,
  ScrollView,
  Pressable,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplet,
  MapPin,
  Navigation,
  Play,
  RefreshCw,
  Star,
  Sun,
  Wind,
  Gauge,
  Radar,
  CloudRain,
  Clock3,
} from 'lucide-react-native';
import { type Station, type Day, forecastCondition, zagrebDate } from '../data';
import type { Hourly, Hour } from '../data/useHourly';
import { stationSky, windFrom } from '../data/stationInfo';
import { condition, formatTime, temp, wind, num } from '../preferences';
import { T, gold, marine, styles as s, useUI } from './theme';
import { Sky, WeatherIcon } from './Sky';
import { ShareReading } from './Toolbar';

const ice = '#c3e3f3';
const white = '#ffffff';
type HourMode = 'all' | 'rain' | 'wind';
function HourCard({
  mode,
  hour,
  active,
  choose,
  width,
}: {
  mode: HourMode;
  hour: Hour;
  active: boolean;
  choose: () => void;
  width: number;
}) {
  const { p, hr } = useUI();
  const clock = formatTime(hour.at, false);
  const { angle } = windFrom(hour.direction, hr);
  const label = forecastCondition(hour.code, p.lang);
  const probability = hour.probability == null ? '–' : hour.probability + ' %';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: active }}
      accessibilityLabel={[
        formatTime(hour.at),
        temp(hour.temp, p),
        label,
        probability,
        hour.direction
          ? (hr ? 'Vjetar ' : 'Wind ') + windFrom(hour.direction, hr).label
          : undefined,
      ]
        .filter(Boolean)
        .join(' · ')}
      onPress={choose}
      style={({ pressed }) => [
        s.center,
        {
          gap: 4,
          width,
          paddingTop: 10,
          paddingBottom: 11,
          borderTopWidth: 2,
          borderTopColor: active ? gold : 'transparent',
          backgroundColor: pressed || active ? '#ffffff19' : 'transparent',
        },
      ]}
    >
      <T size={14} color={active ? gold : white} regular>
        {clock}
      </T>
      {mode === 'rain' ? (
        <>
          <View
            style={{
              height: 52,
              width: 21,
              backgroundColor: '#ffffff14',
              borderRadius: 6,
              overflow: 'hidden',
              justifyContent: 'flex-end',
            }}
          >
            {hour.probability != null ? (
              <View
                style={{
                  height: (52 * hour.probability) / 100,
                  backgroundColor: '#66d9ff',
                  borderRadius: 5,
                }}
              />
            ) : (
              <T color={ice} size={15} style={{ alignSelf: 'center', marginBottom: 15 }}>
                –
              </T>
            )}
          </View>
          <T size={14} color={white}>
            {probability}
          </T>
        </>
      ) : mode === 'wind' ? (
        <>
          <View
            style={[
              s.center,
              {
                width: 49,
                height: 49,
                borderWidth: 1,
                borderRadius: 26,
                borderColor: '#9acbf45c',
                backgroundColor: '#173551',
              },
            ]}
          >
            {angle != null ? (
              <View style={{ transform: [{ rotate: `${angle + 135}deg` }] }}>
                <Navigation color="#80dfff" fill="#80dfff" size={23} />
              </View>
            ) : (
              <T color={ice}>{hour.direction === 'C' ? '○' : '–'}</T>
            )}
          </View>
          <T size={14} color={white}>
            {windFrom(hour.direction, hr).label}
          </T>
        </>
      ) : (
        <>
          <T size={21} color={white} regular style={{ letterSpacing: -0.9 }}>
            {temp(hour.temp, p)}
          </T>
          <View style={[s.center, { width: 64 }]}>
            <WeatherIcon code={hour.code} night={hour.night} size={43} />
            {angle != null && (
              <View
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  transform: [{ rotate: `${angle + 135}deg` }],
                }}
              >
                <Navigation color={ice} fill="#87c7e4" strokeWidth={1.35} size={12} />
              </View>
            )}
          </View>
          <View style={[s.row, { gap: 4 }]}>
            <Droplet color="#91d8ff" size={14} strokeWidth={1.8} />
            <T regular size={13} color={white}>
              {probability}
            </T>
          </View>
        </>
      )}
    </Pressable>
  );
}
function Hours({
  st,
  hourly,
  sun,
}: {
  st: Station;
  hourly: Hourly;
  sun?: ReturnType<typeof stationSky>;
}) {
  const { hr, p } = useUI();
  const { hours, place, issued, loading, stale, failed } = hourly;
  const [mode, setMode] = useState<HourMode>('all');
  const [picked, pick] = useState<number>();
  const [start, scroll] = useState(0);
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const [width, measure] = useState(Math.min(510, screenWidth));
  const list = useRef<ScrollView>(null);

  const cell = Math.max(69 * fontScale, Math.min(width / 5.2, 94 * fontScale));
  const index = Math.min(hours.length - 1, Math.max(0, Math.floor((start + cell * 0.4) / cell)));
  const active = hours.find((h) => h.at === picked);
  const shown = hours[index]?.at ?? Date.now();
  const tomorrow = zagrebDate(shown) !== zagrebDate();
  const day = tomorrow ? formatTime(shown).split(' ')[0] : hr ? 'Danas' : 'Today';
  const times = useMemo(
    () => (tomorrow ? stationSky(st, zagrebDate(shown)) : sun),
    [st, sun, tomorrow, zagrebDate(shown)],
  );
  const cells = useMemo(
    () =>
      hours.map((h) => (
        <HourCard
          hour={h}
          mode={mode}
          key={h.at}
          width={cell}
          active={h.at === picked}
          choose={() => pick(h.at === picked ? undefined : h.at)}
        />
      )),
    [hours, picked, cell, mode],
  );
  if (st.eu) return null;
  const arrows =
    Platform.OS === 'web' && width > 360 && fontScale <= 1.2 && hours.length * cell > width;
  function arrow(forward: boolean) {
    const Icon = forward ? ChevronRight : ChevronLeft;
    const disabled = forward ? start + width >= hours.length * cell - 2 : start <= 1;
    return (
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        accessibilityLabel={
          forward ? (hr ? 'Sljedeći sati' : 'Next hours') : hr ? 'Prethodni sati' : 'Previous hours'
        }
        style={[s.center, { width: 27, height: 35, opacity: disabled ? 0.37 : 1 }]}
        onPress={() =>
          list.current?.scrollTo({
            x: Math.max(0, start + (forward ? 1 : -1) * Math.floor(width / cell) * cell),
            animated: true,
          })
        }
      >
        <Icon color={white} size={19} />
      </Pressable>
    );
  }
  return (
    <View style={{ marginTop: 8 }} onLayout={(e) => measure(e.nativeEvent.layout.width)}>
      {hours.length > 0 && (
        <View
          style={[
            s.row,
            {
              gap: 3,
              marginHorizontal: 12,
              padding: 3,
              borderRadius: 24,
              backgroundColor: '#091627',
            },
          ]}
        >
          {(
            [
              ['all', hr ? 'Po satima' : 'Hourly', Clock3],
              ['rain', hr ? 'Oborine' : 'Rain', CloudRain],
              ['wind', hr ? 'Vjetar' : 'Wind', Wind],
            ] as const
          ).map(([id, title, Icon]) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={title}
              accessibilityState={{ selected: mode === id }}
              onPress={() => {
                setMode(id);
                pick(undefined);
              }}
              style={({ pressed }) => [
                s.row,
                s.flex,
                {
                  gap: 5,
                  justifyContent: 'center',
                  height: 38,
                  borderRadius: 21,
                  opacity: pressed ? 0.7 : 1,
                  backgroundColor: mode === id ? '#23537b' : 'transparent',
                },
              ]}
            >
              <Icon color={mode === id ? '#8ce9ff' : ice} size={16} />
              <T
                size={12}
                color={mode === id ? white : ice}
                bold={mode === id}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.2}
                style={{ flexShrink: 1 }}
              >
                {title}
              </T>
            </Pressable>
          ))}
        </View>
      )}
      <View
        style={[
          s.between,
          {
            minHeight: 36,
            marginHorizontal: 15,
            paddingVertical: 2,
            gap: 3,
            borderBottomWidth: 1,
            borderBottomColor: '#b9e6f82b',
            flexWrap: 'wrap',
          },
        ]}
      >
        <T color={white} size={13}>
          {day}
        </T>
        <View style={[s.row, { gap: 2 }]}>
          {arrows && arrow(false)}
          {times && (
            <>
              <Sun size={16} color={gold} style={{ marginRight: 2 }} />
              <ArrowUp size={13} color={ice} />
              <T size={13} color={white}>
                {formatTime(times.sunrise, false)}
              </T>
              <ArrowDown size={13} color={ice} style={{ marginLeft: 4 }} />
              <T size={13} color={white}>
                {formatTime(times.sunset, false)}
              </T>
            </>
          )}
          {arrows && arrow(true)}
        </View>
      </View>
      {hours.length > 0 ? (
        <View>
          <ScrollView
            horizontal
            ref={list}
            nestedScrollEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={100}
            onScroll={(e) => scroll(e.nativeEvent.contentOffset.x)}
          >
            {cells}
          </ScrollView>
          {mode !== 'all' && (
            <T
              testID="hourly-explanation"
              size={12}
              color={ice}
              style={{ marginHorizontal: 16, marginBottom: 10 }}
            >
              {mode === 'rain'
                ? hr
                  ? 'Vjerojatnost oborine po satu · DHMZ'
                  : 'Hourly precipitation probability · DHMZ'
                : hr
                  ? 'Oznaka pokazuje odakle vjetar puše, strelica kamo puše.'
                  : 'The label shows where the wind comes from. The arrow shows where it blows.'}
            </T>
          )}
          {active && (
            <View
              style={{
                padding: 12,
                marginHorizontal: 13,
                marginBottom: 8,
                backgroundColor: '#001f3477',
                borderRadius: 16,
                gap: 5,
              }}
            >
              <T color={white}>
                {formatTime(active.at)} · {temp(active.temp, p, 1)}
                {p.unit.slice(-1)}
                {active.code ? ' · ' + forecastCondition(active.code, p.lang) : ''}
              </T>
              <T size={13} color={ice}>
                {hr ? 'Vjerojatnost oborine' : 'Precipitation chance'}{' '}
                {active.probability == null ? '–' : active.probability + ' %'}
                {active.direction
                  ? ' · ' + (hr ? 'Vjetar ' : 'Wind ') + windFrom(active.direction, hr).label
                  : ''}
              </T>
              {!!issued && (
                <T color={ice} size={12}>
                  {hr ? 'DHMZ · prognoza ažurirana ' : 'DHMZ · forecast updated '}
                  {formatTime(issued)}
                </T>
              )}
            </View>
          )}
          {(stale || failed || place !== st.name) && (
            <T
              color={stale || failed ? gold : ice}
              size={12}
              style={{ marginHorizontal: 15, marginBottom: 7 }}
            >
              {hr ? 'Prognoza' : 'Forecast'} · {place}
              {stale
                ? hr
                  ? ' · zastarjelo'
                  : ' · outdated'
                : failed
                  ? hr
                    ? ' · spremljeno'
                    : ' · saved'
                  : ''}
            </T>
          )}
        </View>
      ) : (
        <View style={[s.row, { paddingHorizontal: 15, minHeight: 63 }]}>
          {loading && <ActivityIndicator color={gold} />}
          <T color={ice} regular size={13} style={s.flex}>
            {loading
              ? hr
                ? 'Dohvaćam satnu prognozu…'
                : 'Loading hourly forecast…'
              : hr
                ? 'Satna prognoza trenutačno nije dostupna za ovu postaju.'
                : 'Hourly forecast currently unavailable for this station.'}
          </T>
        </View>
      )}
    </View>
  );
}

export type OverviewProps = {
  st: Station;
  today?: Day;
  hourly: Hourly;
  fav: boolean;
  pending: boolean;
  star: () => void;
  search: () => void;
  radar: () => void;
  refresh?: () => void;
  sun?: ReturnType<typeof stationSky>;
};
export function Overview({
  st,
  today,
  hourly,
  fav,
  star,
  search,
  radar,
  refresh,
  pending,
  sun,
}: OverviewProps) {
  const { hr, p, wide } = useUI();
  const { width, fontScale } = useWindowDimensions();
  const tiny = width < 360 || fontScale > 1.18;
  const skyAtReading =
    sun && zagrebDate(st.at) === zagrebDate() ? sun : stationSky(st, zagrebDate(st.at));
  const night =
    st.night ?? (!!skyAtReading && (st.at < skyAtReading.sunrise || st.at > skyAtReading.sunset));
  const place = /^(Zagreb|Split|Dubrovnik|Rijeka|Zadar|Pula|Osijek|Vukovar)-/.test(st.name)
    ? st.name.split('-')[0]
    : st.name;
  const value = temp(st.temp, p, 1);
  const dir = windFrom(st.direction, hr).label;
  const [expanded, expand] = useState(false);
  return (
    <View
      style={{
        overflow: 'hidden',
        borderRadius: wide ? 20 : 0,
        backgroundColor: marine,
        paddingBottom: 13,
      }}
    >
      <View>
        <Sky desc={st.condition} night={night} />
        <View style={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 16 }}>
          <View style={[s.between, { gap: 2 }]}>
            <Pressable
              onPress={search}
              accessibilityRole="button"
              style={[s.row, s.flex, { gap: 7, minHeight: 44 }]}
            >
              {p.gps ? (
                <Navigation color="#80dfff" size={20} fill="#80dfff" />
              ) : (
                <MapPin color="#80dfff" size={21} />
              )}
              <T
                color={white}
                bold
                size={tiny ? 22 : 26}
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{ letterSpacing: -0.75, flexShrink: 1 }}
              >
                {place}
              </T>
              <ChevronDown size={18} color={ice} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={star}
              style={s.action}
              accessibilityLabel={
                fav
                  ? hr
                    ? 'Ukloni iz omiljenih'
                    : 'Remove favourite'
                  : hr
                    ? 'Dodaj u omiljene'
                    : 'Add favourite'
              }
            >
              <Star size={21} color={fav ? gold : white} fill={fav ? gold : 'none'} />
            </Pressable>
            {!!refresh && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hr ? 'Osvježi' : 'Refresh'}
                disabled={pending}
                onPress={refresh}
                style={[s.action, { marginRight: -9 }]}
              >
                {pending ? (
                  <ActivityIndicator color={ice} />
                ) : (
                  <RefreshCw color={white} size={19} />
                )}
              </Pressable>
            )}
          </View>
          <T color={ice} size={12}>
            {p.gps ? (hr ? 'Najbliža postaja' : 'Nearest station') : hr ? 'Postaja' : 'Station'} ·{' '}
            {st.name}
          </T>
          <View style={[s.between, { minHeight: 122, marginTop: 4, gap: 5 }]}>
            <View style={{ flex: 1, gap: 0 }}>
              <T
                color={white}
                regular
                size={(tiny ? 70 : 82) * Math.min(1, 4.25 / value.length)}
                maxFontSizeMultiplier={1.12}
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{ letterSpacing: -3.5, includeFontPadding: false }}
              >
                {value}
              </T>
              <T size={tiny ? 16 : 19} color={white} style={{ marginTop: -5, letterSpacing: -0.3 }}>
                {condition(st.condition, p.lang)}
              </T>
            </View>
            {!!st.condition && (
              <View style={{ marginRight: tiny ? 0 : 8 }}>
                <WeatherIcon desc={st.condition} night={night} size={tiny ? 103 : 132} />
              </View>
            )}
          </View>
          <View style={[s.between, { marginTop: 11, flexWrap: 'wrap' }]}>
            <View style={{ flexGrow: 1, gap: 2 }}>
              <T size={12} color={st.stale ? gold : '#f2faff'}>
                {st.stale ? (hr ? 'Zastarjelo' : 'Outdated') : hr ? 'Mjerenje' : 'Measured'} ·{' '}
                {formatTime(st.at)}
              </T>
              <T size={11} color={ice}>
                {hr ? 'Izvor' : 'Source'}: DHMZ · {p.unit}
              </T>
            </View>
            <Pressable
              onPress={radar}
              accessibilityRole="button"
              accessibilityLabel={hr ? 'Pokreni animirani radar' : 'Play animated radar'}
              style={({ pressed }) => [
                s.row,
                {
                  backgroundColor: pressed ? '#b8e3ff' : gold,
                  borderRadius: 24,
                  gap: 7,
                  paddingHorizontal: tiny ? 12 : 15,
                  minHeight: 44,
                },
              ]}
            >
              <Radar color={marine} size={20} strokeWidth={2.2} />
              <T color={marine} size={14} bold>
                {tiny ? 'Radar' : hr ? 'Radar oborina' : 'Rain radar'}
              </T>
              <Play size={13} fill={marine} color={marine} />
            </Pressable>
          </View>
        </View>
      </View>
      <View
        style={[
          s.row,
          {
            paddingHorizontal: 10,
            gap: 0,
            marginHorizontal: 12,
            paddingVertical: 13,
            backgroundColor: '#16324c',
            borderRadius: 16,
          },
        ]}
      >
        {[
          {
            icon: Wind,
            label: (hr ? 'Vjetar' : 'Wind') + (dir === '–' ? '' : ' · ' + dir),
            value: st.wind == null ? '–' : wind(st.wind, p) + ' ' + p.speed,
          },
          {
            icon: Droplet,
            label: hr ? 'Vlaga' : 'Humidity',
            value: st.humidity == null ? '–' : st.humidity + ' %',
          },
          {
            icon: Gauge,
            label: st.pressureAtStation
              ? hr
                ? 'Na postaji'
                : 'At station'
              : hr
                ? 'Tlak'
                : 'Pressure',
            value: st.pressure == null ? '–' : num(st.pressure, p.lang, 0) + ' hPa',
          },
        ].map(({ icon: Icon, label, value }, i) => (
          <View
            key={i}
            style={[
              s.center,
              {
                gap: 4,
                paddingHorizontal: 2,
                flex: i === 1 ? 0.83 : 1,
                borderLeftWidth: i ? 1 : 0,
                borderLeftColor: '#ffffff23',
              },
            ]}
          >
            <View style={[s.row, { gap: 4 }]}>
              <Icon size={15} color="#80dfff" />
              <T size={11} color={ice} numberOfLines={1} style={{ flexShrink: 1 }}>
                {label}
              </T>
            </View>
            <T
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.16}
              size={tiny ? 12 : 14}
              color={white}
            >
              {value}
            </T>
          </View>
        ))}
      </View>
      <Hours st={st} hourly={hourly} sun={sun} />
      {!!today && (
        <View
          style={[
            s.row,
            {
              gap: 5,
              marginTop: 4,
              marginHorizontal: 12,
              paddingLeft: 10,
              paddingRight: 3,
              paddingVertical: 9,
              backgroundColor: '#173551',
              borderRadius: 16,
            },
          ]}
        >
          <Pressable
            onPress={() => expand(!expanded)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={[s.row, s.flex]}
          >
            <WeatherIcon code={today.code} size={43} />
            <View style={[s.flex, { gap: 2 }]}>
              <T size={12} color={today.stale ? gold : '#caf0ff'}>
                {today.region} ·{' '}
                {today.stale
                  ? hr
                    ? 'starija prognoza'
                    : 'older forecast'
                  : hr
                    ? 'prognoza za danas'
                    : 'today’s forecast'}
              </T>
              <T
                size={15}
                regular
                color={white}
                numberOfLines={expanded ? undefined : 2}
                style={{ lineHeight: 21 }}
              >
                {expanded && today.text
                  ? (today.region === 'Zagreb' ? 'Zagreb' : hr ? 'Hrvatska' : 'Croatia') +
                    ' · DHMZ (HR)\n' +
                    today.text.trim()
                  : [today.condition, '↓ ' + temp(today.min, p) + '   ↑ ' + temp(today.max, p)]
                      .filter(Boolean)
                      .join(' · ')}
              </T>
            </View>
            {!!today.text && (
              <ChevronDown
                color={ice}
                size={16}
                style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }}
              />
            )}
          </Pressable>
          <ShareReading st={st} />
        </View>
      )}
    </View>
  );
}
