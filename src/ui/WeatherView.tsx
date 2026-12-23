import React, { useState } from 'react';
import { Pressable, View, Linking, useWindowDimensions } from 'react-native';
import {
  ArrowDown,
  ArrowUp,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplet,
  Gauge,
  MapPin,
  Moon,
  Navigation,
  RadioTower,
  ShieldCheck,
  Snowflake,
  Sun,
  TriangleAlert,
  Wind,
  CloudDrizzle,
  Plus,
  Minus,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Day, Station, Weather, forecastFor, forecastCondition, warningsFor, zagrebDate } from '../data';
import { condition, formatTime, num, sky, temp, wind, Tab } from '../preferences';
import { T, Heading, Card, styles as s, useUI } from './theme';
import { Landscape } from './Landscape';
import { RadarView } from './RadarView';

function Symbol({
  desc,
  night = false,
  size = 24,
  onHero = false,
}: {
  desc?: string;
  night?: boolean;
  size?: number;
  onHero?: boolean;
}) {
  const { c } = useUI();
  const kind = sky(desc?.toLowerCase());
  const Icon = {
    cloud: /djelomi|umjeren/.test(desc ?? '') ? CloudSun : Cloud,
    sun: night ? Moon : Sun,
    storm: CloudLightning,
    snow: Snowflake,
    fog: CloudFog,
    rain: CloudRain,
    neutral: Wind,
  }[kind];
  return (
    <Icon
      size={size}
      color={onHero ? '#fff' : kind === 'sun' ? c.accent : kind === 'rain' ? c.blue : c.purple}
      strokeWidth={1.85}
    />
  );
}

function Hero({ st, today, choose }: { st: Station; today?: Day; choose: () => void }) {
  const { hr, p, wide } = useUI();
  const hrTime = Number(formatTime(st.at, false).slice(0, 2));
  const { width } = useWindowDimensions();
  const small = width < 370;
  const night = hrTime < 6 || hrTime >= 20;
  const degrees = temp(st.temp, p, 1).replace('°', '');
  const degreeSize = (wide ? 100 : small ? 76 : 88) * Math.min(1, 3.8 / degrees.length);
  const location = /^(Zagreb|Split|Dubrovnik|Rijeka|Zadar|Pula|Osijek|Vukovar)-/.test(st.name)
    ? st.name.split('-')[0]
    : st.name;
  return (
    <View
      style={{
        borderRadius: 28,
        overflow: 'hidden',
        backgroundColor: '#514162',
        minHeight: wide ? 328 : small ? 275 : 298,
        padding: wide ? 26 : 21,
        justifyContent: 'space-between',
        gap: 4,
      }}
    >
      <Landscape condition={st.condition} night={night} active />
      <Pressable
        onPress={choose}
        accessibilityRole="button"
        style={{ alignSelf: 'flex-start', maxWidth: '100%', gap: 4 }}
      >
        <View style={[s.row, { gap: 6 }]}>
          {p.gps ? <Navigation fill="#fff" color="#fff" size={18} /> : <MapPin color="#fff" size={20} />}
          <T
            size={small ? 22 : 26}
            bold
            numberOfLines={1}
            color="white"
            style={{ flexShrink: 1, letterSpacing: -0.8 }}
          >
            {location}
          </T>
          <ChevronDown color="#fff" size={19} />
        </View>
        <T size={12} color="#f0e9fa" style={{ textShadowColor: '#27152e66', textShadowRadius: 5 }}>
          {p.gps ? (hr ? 'Najbliža postaja' : 'Nearest station') : hr ? 'Postaja' : 'Station'} ·{' '}
          {st.name}
        </T>
      </Pressable>
      <View style={{ gap: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
          <T
            size={degreeSize}
            regular
            color="white"
            style={{ letterSpacing: -5, lineHeight: wide ? 125 : 108, includeFontPadding: false }}
          >
            {degrees}
          </T>
          <T size={30} color="#fff" style={{ marginTop: 13, marginLeft: 6 }}>
            {p.unit}
          </T>
        </View>
        <View style={s.row}>
          {st.condition && <Symbol desc={st.condition} night={night} onHero />}
          <T size={small ? 17 : 19} color="white" bold style={{ flexShrink: 1 }}>
            {condition(st.condition, p.lang)}
          </T>
        </View>
      </View>
      <View style={{ gap: 9, marginTop: 9 }}>
        {today && (
          <View style={[s.row, { gap: 4 }]}>
            <ArrowDown color="#e2dafb" size={15} />
            <T color="#fff" bold>
              {temp(today.min, p)}
            </T>
            <ArrowUp color="#ffdb8d" size={15} />
            <T color="#fff" bold>
              {temp(today.max, p)}
            </T>
            <T size={12} color="#f3e7fb" style={{ marginLeft: 5, flexShrink: 1 }}>
              {(hr ? 'Prognoza' : 'Forecast') + ' · ' + today.region}
              {today.stale ? (hr ? ' · starija' : ' · old') : ''}
            </T>
          </View>
        )}
        <View style={[s.row, { gap: 6 }]}>
          <RadioTower size={15} color="#d5c6e7" />
          <T size={12} color={st.stale ? '#ffcd7b' : '#e6ddf1'} style={{ flexShrink: 1 }}>
            {st.stale ? (hr ? 'Zastarjelo' : 'Outdated') : hr ? 'Mjerenje' : 'Measured'} ·{' '}
            {formatTime(st.at)} · DHMZ
          </T>
        </View>
      </View>
    </View>
  );
}

function Metrics({ st }: { st: Station }) {
  const { c, p, hr } = useUI();
  const { width, fontScale } = useWindowDimensions();
  const [detail, set] = useState(false);
  const items = [
    {
      Icon: Droplet,
      title: hr ? 'Vlaga' : 'Humidity',
      value: num(st.humidity, p.lang),
      unit: '%',
      tone: c.blue,
    },
    {
      Icon: Wind,
      title: hr ? 'Vjetar' : 'Wind',
      value: wind(st.wind, p),
      unit: p.speed,
      tone: c.purple,
    },
    {
      Icon: Gauge,
      title: hr ? 'Tlak' : 'Pressure',
      value: num(st.pressure, p.lang, 0),
      unit: 'hPa',
      tone: c.accent,
    },
    {
      Icon: CloudDrizzle,
      title: hr ? 'Oborine' : 'Rainfall',
      value: st.rain?.value === 0 ? (hr ? '<0,1' : '<0.1') : num(st.rain?.value, p.lang),
      unit: 'mm / 24 h',
      tone: c.blue,
    },
  ];
  const narrow = width < 355 || fontScale > 1.18;
  return (
    <Pressable
      onPress={() => set(!detail)}
      accessibilityRole="button"
      accessibilityState={{ expanded: detail }}
      accessibilityLabel={hr ? 'Detalji mjerenja' : 'Measurement details'}
    >
      <Card style={{ padding: 0, paddingVertical: 16 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 17 }}>
          {items.map(({ Icon, title, value, unit, tone }, i) => (
            <View
              key={title}
              style={{
                width: narrow ? '50%' : '25%',
                gap: 2,
                alignItems: 'center',
                borderLeftWidth: i % (narrow ? 2 : 4) ? 1 : 0,
                borderLeftColor: c.line,
              }}
            >
              <Icon color={tone} size={22} strokeWidth={1.9} />
              <T size={12} color={c.muted} style={{ marginTop: 3 }}>
                {title}
              </T>
              <T bold size={20}>
                {value}
              </T>
              <T color={st.rain?.stale && i === 3 ? c.accent : c.muted} size={11}>
                {i === 3 && st.rain?.stale ? '! ' : ''}
                {unit}
              </T>
            </View>
          ))}
        </View>
        {detail && (
          <View
            style={{
              marginHorizontal: 18,
              borderTopWidth: 1,
              borderTopColor: c.line,
              paddingTop: 10,
              gap: 5,
            }}
          >
            <T size={13}>
              {hr ? 'Tlak' : 'Pressure'} · {num(st.pressure, p.lang)} hPa{' '}
              {st.pressureAtStation ? (hr ? '(na postaji)' : '(station level)') : ''}
            </T>
            <T size={13}>
              {hr ? 'Kraj 24-satnog mjerenja oborina' : '24h rainfall period ends'} ·{' '}
              {st.rain ? formatTime(st.rain.at) : '–'}
            </T>
            {st.rain?.stale && (
              <T color={c.accent}>
                {hr ? 'Zastarjelo mjerenje oborina' : 'Outdated rainfall observation'}
              </T>
            )}
          </View>
        )}
      </Card>
    </Pressable>
  );
}

function Alerts({ data }: { data: Weather }) {
  const { c, hr, p } = useUI(),
    [open, set] = useState(false);
  const items = warningsFor(data, p.lang),
    n = items.length;
  const caution = data.alertsStale || data.failed.includes('cap_hr_today.xml');
  const Icon = n || caution ? TriangleAlert : ShieldCheck,
    Arrow = open ? ChevronUp : ChevronDown;
  const colour = items.some((a) => ['Extreme', 'Severe'].includes(a.severity)) ? c.red : c.accent;
  return (
    <View
      style={{
        backgroundColor: n || caution ? c.warn : c.card,
        borderRadius: 20,
        paddingHorizontal: 17,
      }}
    >
      <Pressable
        onPress={() => set(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[s.row, { minHeight: 62, paddingVertical: 12 }]}
      >
        <Icon color={colour} size={21} />
        <View style={{ flex: 1 }}>
          <T bold size={14} color={n ? colour : c.ink}>
            {hr ? 'Upozorenja za Hrvatsku' : 'Croatia warnings'} · {caution && !n ? '–' : n}
          </T>
          {caution && (
            <T size={12} color={colour}>
              {hr ? 'Aktualnost nije potvrđena' : 'Current status unverified'}
            </T>
          )}
        </View>
        <Arrow size={19} color={colour} />
      </Pressable>
      {open && (
        <View style={{ paddingBottom: 16, gap: 12 }}>
          {items.map((a, i) => (
            <View
              key={i}
              style={{ gap: 6, paddingTop: 12, borderTopColor: colour + '55', borderTopWidth: 1 }}
            >
              <T bold>
                {a.area} · {a.event}
              </T>
              <T size={12} color={c.muted}>
                {formatTime(a.onset)} – {formatTime(a.expires)}
              </T>
              <T regular>{a.description}</T>
              {a.instruction && (
                <T size={13} regular>
                  {a.instruction.trim()}
                </T>
              )}
            </View>
          ))}
          <Pressable
            onPress={() =>
              void Linking.openURL('https://meteo.hr/naslovnica-upozorenja-zupanije.php?tab=upozorenja')
            }
            style={s.tap}
          >
            <T color={colour} bold>
              {hr ? 'Provjeri na meteo.hr ↗' : 'Check meteo.hr ↗'}
            </T>
          </Pressable>
        </View>
      )}
    </View>
  );
}
function Forecast({ days, pending }: { days: Day[]; pending: boolean }) {
  const { c, hr, p } = useUI();
  const [expanded, set] = useState('');
  const lo = Math.min(...days.map((d) => d.min)),
    hi = Math.max(...days.map((d) => d.max));
  const range = Math.max(1, hi - lo);
  const today = zagrebDate();
  return (
    <Card>
      <Heading
        Icon={CalendarDays}
        side={
          <T size={12} color={c.muted}>
            Min / Max
          </T>
        }
      >
        {hr ? 'Prognoza' : 'Forecast'}
      </Heading>
      {!days.length && (
        <T color={c.muted}>
          {pending
            ? hr
              ? 'Dohvaćam prognozu…'
              : 'Loading forecast…'
            : hr
              ? 'DHMZ nema dostupnu prognozu za ovu postaju.'
              : 'No DHMZ forecast available for this station.'}
        </T>
      )}
      {days.map((d) => {
        const delta = Math.round((Date.parse(d.date) - Date.parse(today)) / 86400000);
        const weekday = new Intl.DateTimeFormat(hr ? 'hr-HR' : 'en-GB', {
          weekday: 'short',
          timeZone: 'UTC',
        }).format(new Date(d.date));
        const day =
          delta === 0
            ? hr
              ? 'Danas'
              : 'Today'
            : delta === 1
              ? hr
                ? 'Sutra'
                : 'Tomorrow'
              : weekday[0].toUpperCase() + weekday.slice(1) + ' ' + d.date.slice(-2) + '.';
        const open = expanded === d.date;
        return (
          <Pressable
            key={d.date}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            onPress={() => set(open ? '' : d.date)}
            style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 12, gap: 9 }}
          >
            <View style={[s.row, { minHeight: 42, gap: 6 }]}>
              <View style={{ width: '32%' }}>
                <T bold>{day}</T>
                <T size={11} color={c.muted}>
                  {d.region}
                </T>
              </View>
              <View style={{ width: 24 }}>
                {d.condition && <Symbol desc={forecastCondition(d.code, 'hr')} size={22} />}
              </View>
              <T size={14} color={c.muted} style={{ width: 34, textAlign: 'right' }}>
                {temp(d.min, p)}
              </T>
              <View style={{ flex: 1, height: 6, borderRadius: 6, backgroundColor: c.raised }}>
                <LinearGradient
                  colors={['#9b93ef', '#f6a78e', '#ffcc72']}
                  start={{ x: 0, y: 0.5 }}
                  end={{ x: 1, y: 0.5 }}
                  style={{
                    position: 'absolute',
                    height: 6,
                    borderRadius: 6,
                    left: (((d.min - lo) / range) * 94 + '%') as `${number}%`,
                    width: (6 + ((d.max - d.min) / range) * 94 + '%') as `${number}%`,
                  }}
                />
              </View>
              <T bold size={14} style={{ width: 34, textAlign: 'right' }}>
                {temp(d.max, p)}
              </T>
              {open ? <Minus size={13} color={c.muted} /> : <Plus size={13} color={c.muted} />}
            </View>
            {d.stale && (
              <T size={12} color={c.accent}>
                {hr ? 'Starija prognoza' : 'Older forecast'}
              </T>
            )}
            {open && (
              <View style={{ gap: 7, paddingBottom: 6 }}>
                <T color={c.purple} bold>
                  {d.date} · {d.condition ?? d.region}
                </T>
                {!!d.text && (
                  <>
                    <T size={12} color={c.muted}>
                      {d.region === 'Zagreb' ? 'Zagreb' : hr ? 'Hrvatska' : 'Croatia'} · DHMZ (HR)
                    </T>
                    <T size={14} regular style={{ lineHeight: 22 }}>
                      {d.text.trim()}
                    </T>
                  </>
                )}
              </View>
            )}
          </Pressable>
        );
      })}
    </Card>
  );
}
function More({ st }: { st: Station }) {
  const { c, p, hr } = useUI();
  const dir = st.direction === 'C' ? (hr ? 'Tišina' : 'Calm') : (st.direction ?? '–');
  return (
    <Card>
      <Heading Icon={RadioTower}>{hr ? 'Podaci postaje' : 'Station data'}</Heading>
      <View style={s.between}>
        <T color={c.muted}>{hr ? 'Smjer vjetra' : 'Wind direction'}</T>
        <T bold>{dir}</T>
      </View>
      {(
        [
          ['rain', hr ? 'Oborine u 24 h' : 'Rainfall in 24 h'],
          ['uv', hr ? 'UV indeks' : 'UV index'],
          ['sea', hr ? 'Temperatura mora' : 'Sea temperature'],
          ['snow', hr ? 'Visina snijega' : 'Snow depth'],
        ] as const
      ).map(([key, title]) => {
        const r = st[key];
        return (
          <View style={s.between} key={key}>
            <View style={s.flex}>
              <T color={c.muted}>{title}</T>
              {r && (
                <T size={11} color={r.stale ? c.accent : c.muted}>
                  {formatTime(r.at)}
                  {r.stale ? (hr ? ' · Zastarjelo' : ' · Outdated') : ''}
                </T>
              )}
            </View>
            <T bold>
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
      <T size={12} color={c.muted}>
        {hr
          ? 'Crtica označava nedostupno mjerenje. Vrijeme je prikazano po hrvatskom vremenu.'
          : 'A dash means no reading. Times are shown in Croatian local time.'}
      </T>
    </Card>
  );
}
export function WeatherView({
  data,
  st,
  go,
  pending,
}: {
  pending: boolean;
  data: Weather;
  st: Station;
  go: (tab: Tab) => void;
}) {
  const { p, wide } = useUI(),
    days = forecastFor(data, st, p.lang);
  const hero = (
    <Hero st={st} today={days.find((d) => d.date === zagrebDate())} choose={() => go('locations')} />
  );
  const metrics = <Metrics st={st} />,
    alerts = pending && !data.alerts.length ? null : <Alerts data={data} />,
    forecast = <Forecast days={days} pending={pending} />,
    more = <More st={st} />,
    radar = <RadarView open={() => go('radar')} />;
  return wide ? (
    <View style={{ flexDirection: 'row', gap: 20 }}>
      <View style={[s.stack, { flex: 1.16 }]}>
        {hero}
        {metrics}
        {more}
      </View>
      <View style={[s.stack, s.flex]}>
        {alerts}
        {forecast}
        {radar}
      </View>
    </View>
  ) : (
    <View style={s.stack}>
      {hero}
      {metrics}
      {alerts}
      {forecast}
      {radar}
      {more}
    </View>
  );
}
