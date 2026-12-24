import React from 'react';
import { View, Pressable } from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  SunMoon,
  Thermometer,
  RadioTower,
  CloudDrizzle,
  Droplet,
  Gauge,
  Wind,
  Sun,
  Snowflake,
  Waves,
} from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { type Station } from '../data';
import { nearby, windFrom, stationSky } from '../data/stationInfo';
import { num, formatTime, temp, wind, stationKey } from '../preferences';
import { T, Panel, useUI, styles as s } from './theme';

export function Nearby({
  st,
  stations,
  choose,
}: {
  st: Station;
  stations: Station[];
  choose: (id: string) => void;
}) {
  const { hr, p, c } = useUI();
  const close = nearby(st, stations);
  if (!close.length) return null;
  return (
    <Panel Icon={Thermometer} title={hr ? 'Mjerenja u blizini' : 'Nearby observations'}>
      {close.map(({ other, km }) => (
        <Pressable
          key={stationKey(other)}
          accessibilityRole="button"
          onPress={() => choose(stationKey(other))}
          style={({ pressed }) => [
            s.row,
            {
              backgroundColor: pressed ? c.raised : c.card,
              paddingVertical: 13,
              paddingHorizontal: 13,
              borderBottomWidth: 1,
              borderBottomColor: c.line,
            },
          ]}
        >
          <View style={[s.flex, { gap: 4 }]}>
            <T size={14} color={c.primary}>
              {other.name}
            </T>
            <T size={11} color={other.stale ? c.accent : c.muted}>
              {other.stale ? (hr ? 'Staro · ' : 'Old · ') : ''}
              {formatTime(other.at)} · {num(km, p.lang, 1)} km
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <T color={other.temp != null && other.temp < 0 ? c.low : c.ink} size={19}>
              {temp(other.temp, p, 1)}
            </T>
            <T color={c.muted} size={12}>
              {other.wind != null
                ? (other.direction ? windFrom(other.direction, hr).label + ' ' : '') +
                  wind(other.wind, p) +
                  ' ' +
                  p.speed
                : windFrom(other.direction, hr).label}
            </T>
          </View>
          <ChevronRight size={16} color={c.muted} />
        </Pressable>
      ))}
    </Panel>
  );
}

export function StationPanel({ st }: { st: Station }) {
  const { hr, p, c } = useUI();
  const speed = wind(st.wind, p);
  const items = [
    { Icon: Droplet, title: hr ? 'Vlaga' : 'Humidity', text: num(st.humidity, p.lang) + ' %' },
    {
      Icon: Wind,
      title: hr ? 'Vjetar' : 'Wind',
      text:
        st.wind == null
          ? windFrom(st.direction, hr).label
          : speed + ' ' + p.speed + (st.direction ? ' · ' + windFrom(st.direction, hr).label : ''),
    },
    {
      Icon: Gauge,
      title:
        (hr ? 'Tlak' : 'Pressure') + (st.pressureAtStation ? (hr ? ' na postaji' : ' at station') : ''),
      text: num(st.pressure, p.lang) + ' hPa',
    },
  ];
  return (
    <Panel Icon={RadioTower} title={hr ? 'Podaci postaje' : 'Station data'}>
      <View
        style={[s.between, { paddingHorizontal: 14, paddingVertical: 12, backgroundColor: c.raised }]}
      >
        <T size={13} style={s.flex}>
          {st.name}
        </T>
        <T size={12} color={st.stale ? c.accent : c.muted}>
          {st.stale ? (hr ? 'Zastarjelo · ' : 'Old · ') : ''}
          {formatTime(st.at)}
        </T>
      </View>
      <View style={{ paddingHorizontal: 14 }}>
        {items.map(({ Icon, title, text }) => (
          <View
            key={title}
            style={[s.row, { minHeight: 45, borderBottomWidth: 1, borderBottomColor: c.line }]}
          >
            <Icon size={18} color={c.primary} />
            <T style={s.flex} color={c.muted} regular>
              {title}
            </T>
            <T>{text}</T>
          </View>
        ))}
        {!st.eu &&
          (
            [
              ['rain', hr ? 'Oborine u 24 h' : 'Rainfall in 24 h', CloudDrizzle],
              ['sea', hr ? 'Temperatura mora' : 'Sea temperature', Waves],
              ['snow', hr ? 'Visina snijega' : 'Snow depth', Snowflake],
              ['uv', hr ? 'UV indeks' : 'UV index', Sun],
            ] as const
          ).map(([key, title, Icon]) => {
            const r = st[key];
            return (
              <View
                key={key}
                style={[
                  s.row,
                  { minHeight: 45, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: c.line },
                ]}
              >
                <Icon color={c.primary} size={18} />
                <View style={s.flex}>
                  <T color={c.muted} regular>
                    {title}
                  </T>
                  {!!r && (
                    <T size={11} color={r.stale ? c.accent : c.muted}>
                      {formatTime(r.at)}
                      {r.stale ? (hr ? ' · Zastarjelo' : ' · Outdated') : ''}
                    </T>
                  )}
                </View>
                <T>
                  {!r
                    ? '–'
                    : key === 'sea'
                      ? temp(r.value, p, 1) + p.unit.slice(-1)
                      : key === 'rain' && r.value === 0
                        ? hr
                          ? '<0,1 mm'
                          : '<0.1 mm'
                        : num(r.value, p.lang) + (key === 'snow' ? ' cm' : key === 'rain' ? ' mm' : '')}
                </T>
              </View>
            );
          })}
        <T size={12} color={c.muted} style={{ paddingVertical: 12 }}>
          {hr
            ? 'Crtica označava nedostupno mjerenje. Svi su termini po hrvatskom vremenu.'
            : 'A dash means no reading. Times are shown in Croatian local time.'}
        </T>
      </View>
    </Panel>
  );
}
export function Astro({ sun }: { sun: ReturnType<typeof stationSky> }) {
  const { c, hr } = useUI();
  if (!sun) return null;
  const minute = Math.round((sun.sunset - sun.sunrise) / 60000);
  const waxing = sun.phase < 0.5;
  const limb = 18 * (1 - 2 * sun.fraction);
  return (
    <Panel Icon={SunMoon} title={hr ? 'Sunce i Mjesec' : 'Sun and Moon'}>
      <View style={[s.row, { padding: 15, gap: 12, flexWrap: 'wrap' }]}>
        {[
          [hr ? 'Sunce' : 'Sun', sun.sunrise, sun.sunset],
          [hr ? 'Mjesec' : 'Moon', sun.rise, sun.set],
        ].map(([label, from, to]) => (
          <View key={label} style={{ flex: 1, minWidth: 74, gap: 8 }}>
            <T color={c.primary} size={15}>
              {label}
            </T>
            <View style={s.row}>
              <ArrowUp size={15} color={c.muted} />
              <T>{typeof from === 'number' ? formatTime(from, false) : '–'}</T>
            </View>
            <View style={s.row}>
              <ArrowDown size={15} color={c.muted} />
              <T>{typeof to === 'number' ? formatTime(to, false) : '–'}</T>
            </View>
          </View>
        ))}
        <View style={[s.center, { gap: 4 }]}>
          <Svg width={58} height={58} viewBox="0 0 52 52">
            <Circle cx={26} cy={26} r={25} fill="#0e2e4c" />
            <Circle cx={26} cy={26} r={18} fill="#39556c" />
            <Path
              d={`M26 8A18 18 0 0 ${waxing ? 1 : 0} 26 44A${Math.abs(limb)} 18 0 0 ${waxing === limb < 0 ? 1 : 0} 26 8Z`}
              fill="#fff5c9"
            />
          </Svg>
          <T color={c.muted} size={12}>
            {Math.round(sun.fraction * 100)} %
          </T>
        </View>
      </View>
      <T color={c.muted} size={12} style={{ paddingHorizontal: 14, paddingBottom: 13 }}>
        {hr ? 'Duljina dana' : 'Day length'} · {Math.floor(minute / 60)} h {minute % 60} min ·{' '}
        {hr ? 'Izračun za postaju' : 'Station calculation'}
      </T>
    </Panel>
  );
}
