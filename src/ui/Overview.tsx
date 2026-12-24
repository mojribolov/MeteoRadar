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
} from 'lucide-react-native';
import { type Station, type Day, forecastCondition, zagrebDate } from '../data';
import { useHourly, type Hour } from '../data/useHourly';
import { stationSky, windFrom } from '../data/stationInfo';
import { condition, formatTime, temp, wind } from '../preferences';
import { T, gold, marine, styles as s, useUI } from './theme';
import { Sky, WeatherIcon } from './Sky';
import { ShareReading } from './Toolbar';

const ice = '#c3e3f3';
const white = '#ffffff';
function HourCard({
  hour,
  active,
  choose,
  width,
}: {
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
      accessibilityLabel={[formatTime(hour.at), temp(hour.temp, p), label, probability]
        .filter(Boolean)
        .join(' · ')}
      onPress={choose}
      style={({ pressed }) => [
        s.center,
        {
          gap: 6,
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
      <T size={24} color={white} regular style={{ letterSpacing: -0.9 }}>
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
    </Pressable>
  );
}
function Hours({ st, force, sun }: { st: Station; force: number; sun?: ReturnType<typeof stationSky> }) {
  const { hr, p } = useUI();
  const { hours, place, issued, loading, stale, failed } = useHourly(st, force);
  const [picked, pick] = useState<number>();
  const [start, scroll] = useState(0);
  const { width: screenWidth, fontScale } = useWindowDimensions();
  const [width, measure] = useState(Math.min(510, screenWidth));
  const list = useRef<ScrollView>(null);

  const cell = Math.max(74 * fontScale, Math.min(width / 4.55, 94 * fontScale));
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
          key={h.at}
          width={cell}
          active={h.at === picked}
          choose={() => pick(h.at === picked ? undefined : h.at)}
        />
      )),
    [hours, picked, cell],
  );
  if (st.eu) return null;
  const arrows = Platform.OS === 'web' && width > 360 && fontScale <= 1.2 && hours.length * cell > width;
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
      <View
        style={[
          s.between,
          {
            minHeight: 36,
            marginHorizontal: 15,
            paddingVertical: 2,
            gap: 3,
            borderBottomWidth: 1,
            borderBottomColor: '#b9e6f872',
            flexWrap: 'wrap',
          },
        ]}
      >
        <T color={white} size={13}>
          {hr ? 'Po satima' : 'Hourly'} · {day.toLowerCase()}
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
          {active && (
            <View
              style={{
                padding: 12,
                marginHorizontal: 13,
                marginBottom: 8,
                backgroundColor: '#001f3477',
                borderRadius: 9,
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
  force: number;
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
  force,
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
  const night = !!skyAtReading && (st.at < skyAtReading.sunrise || st.at > skyAtReading.sunset);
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
        borderRadius: wide ? 10 : 0,
        backgroundColor: '#10314b',
        paddingBottom: 13,
      }}
    >
      <Sky desc={st.condition} night={night} />
      <View style={{ paddingTop: 13, paddingHorizontal: 15 }}>
        <View style={s.between}>
          <T color={ice} size={13} regular style={{ flex: 1 }}>
            {today?.region && today.region !== place ? today.region + ' · ' : ''}
            {st.eu ? (hr ? 'Europa' : 'Europe') : hr ? 'Hrvatska' : 'Croatia'}
          </T>
          <T color={st.stale ? gold : ice} size={12}>
            {st.stale ? (hr ? 'Zastarjelo' : 'Outdated') : hr ? 'Mjerenje' : 'Measured'} ·{' '}
            {formatTime(st.at)}
          </T>
        </View>
        <View style={[s.between, { gap: 2, marginVertical: 2 }]}>
          <Pressable
            accessibilityRole="button"
            onPress={search}
            style={[s.row, s.flex, { gap: 6, minHeight: 45 }]}
          >
            {p.gps ? <Navigation size={19} color={white} /> : <MapPin size={20} color={white} />}
            <T
              size={tiny ? 22 : 25}
              color={white}
              numberOfLines={1}
              style={{ flexShrink: 1, letterSpacing: -0.6 }}
            >
              {place}
            </T>
            <ChevronDown size={17} color={ice} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              fav
                ? hr
                  ? 'Ukloni iz omiljenih'
                  : 'Remove favourite'
                : hr
                  ? 'Dodaj u omiljene'
                  : 'Add favourite'
            }
            onPress={star}
            style={s.action}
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
              {pending ? <ActivityIndicator color={ice} /> : <RefreshCw color={white} size={19} />}
            </Pressable>
          )}
        </View>
        <View style={[s.between, { marginBottom: 11 }]}>
          <View style={{ flex: 1.55 }}>
            <View style={[s.row, { gap: 10 }]}>
              <T
                size={(tiny ? 57 : 67) * Math.min(1, 4.1 / value.length)}
                maxFontSizeMultiplier={1.2}
                regular
                color={white}
                adjustsFontSizeToFit
                numberOfLines={1}
                style={{
                  letterSpacing: -3.3,
                  flexShrink: 1,
                  lineHeight: tiny ? 72 : 81,
                  includeFontPadding: false,
                }}
              >
                {value}
              </T>
              {!!st.condition && <WeatherIcon desc={st.condition} night={night} size={tiny ? 52 : 67} />}
            </View>
            <T size={tiny ? 15 : 17} color={white}>
              {condition(st.condition, p.lang)}
            </T>
          </View>
          <View style={{ gap: 6, alignItems: 'flex-end', maxWidth: '41%' }}>
            <View style={[s.row, { gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }]}>
              <Wind color={ice} size={21} />
              <T color={white} regular size={tiny ? 18 : 22}>
                {wind(st.wind, p)}{' '}
                <T color={white} size={13}>
                  {p.speed}
                </T>
              </T>
            </View>
            <T color={ice} regular size={13}>
              {dir}
              {st.humidity != null ? '  ·  ' + (hr ? 'Vlaga ' : 'Humidity ') + st.humidity + '%' : ''}
            </T>
          </View>
        </View>
        <View style={[s.between, { gap: 9, flexWrap: 'wrap', marginTop: 2 }]}>
          <View style={{ flex: 1, gap: 3, minWidth: 106 }}>
            <T color={ice} size={12}>
              {p.gps ? (hr ? 'Najbliža postaja' : 'Nearest station') : hr ? 'Postaja' : 'Station'} ·{' '}
              {st.name}
            </T>
            <T color={ice} regular size={12}>
              Izvor: DHMZ · {p.unit}
            </T>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hr ? 'Pokreni animirani radar' : 'Play animated radar'}
            onPress={radar}
            style={({ pressed }) => [
              s.row,
              {
                gap: 10,
                padding: 3,
                paddingLeft: 13,
                backgroundColor: pressed ? '#bee3f4' : '#fff',
                borderRadius: 25,
                borderTopLeftRadius: 10,
                borderBottomLeftRadius: 10,
              },
            ]}
          >
            <View>
              <T size={14} color={marine} bold>
                {hr ? 'Radar oborina' : 'Rain radar'}
              </T>
              <T size={11} color="#3e657a">
                {hr ? 'Animacija · DHMZ' : 'DHMZ animation'}
              </T>
            </View>
            <View
              style={[s.center, { borderRadius: 23, width: 40, height: 40, backgroundColor: marine }]}
            >
              <Play size={22} fill={gold} color={gold} style={{ marginLeft: 2 }} />
            </View>
          </Pressable>
        </View>
      </View>
      <Hours st={st} force={force} sun={sun} />
      {!!today && (
        <View
          style={[
            s.row,
            {
              gap: 5,
              marginTop: 4,
              marginHorizontal: 10,
              paddingLeft: 10,
              paddingRight: 3,
              paddingVertical: 9,
              backgroundColor: '#085678',
              borderRadius: 9,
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
