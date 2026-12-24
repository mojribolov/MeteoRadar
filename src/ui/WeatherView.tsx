import React, { useState, useMemo } from 'react';
import { View, Pressable, Linking } from 'react-native';
import { ChevronDown, ChevronUp, ShieldCheck, TriangleAlert } from 'lucide-react-native';
import { type Station, type Weather, forecastFor, warningsFor, zagrebDate } from '../data';
import { useHourly } from '../data/useHourly';
import { weekFor } from '../data/week';
import { stationSky } from '../data/stationInfo';
import { formatTime, type Tab } from '../preferences';
import { T, styles as s, useUI } from './theme';
import { Overview } from './Overview';
import { RadarView } from './RadarView';
import { Outlook, TemperatureChart } from './Outlook';
import { Astro, Nearby, StationPanel } from './Regional';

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
        borderRadius: 9,
        paddingHorizontal: 17,
      }}
    >
      <Pressable
        onPress={() => set(!open)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        style={[s.row, { minHeight: 52, paddingVertical: 12 }]}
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

export function WeatherView({
  data,
  st,
  go,
  pending,
  choose,
  force,
  star,
  fav,
  refresh,
}: {
  pending: boolean;
  data: Weather;
  st: Station;
  go: (tab: Tab) => void;
  choose: (id: string) => void;
  force: number;
  star: () => void;
  fav: boolean;
  refresh?: () => void;
}) {
  const { p, wide } = useUI();
  const today = zagrebDate();
  const sun = useMemo(() => stationSky(st, today), [st, today]);
  const hourly = useHourly(st, force);
  const regional = forecastFor(data, st, p.lang);
  const days = weekFor(regional, hourly, p.lang, today);
  const overview = (
    <Overview
      st={st}
      pending={pending}
      hourly={hourly}
      star={star}
      fav={fav}
      refresh={refresh}
      search={() => go('locations')}
      radar={() => go('radar')}
      sun={sun}
      today={regional.find((day) => day.date === today)}
    />
  );
  const forecast = <Outlook key={st.name} days={days} pending={pending || hourly.loading} />;
  const alerts = pending && !data.alerts.length ? null : <Alerts data={data} />;
  const chart = <TemperatureChart days={days} />;
  const radar = <RadarView open={() => go('radar')} />;
  const details = <StationPanel st={st} />;
  const astro = <Astro sun={sun} />;
  const close = <Nearby st={st} stations={data.stations} choose={choose} />;
  return wide ? (
    <View style={{ flexDirection: 'row', gap: 16 }}>
      <View style={[s.stack, { flex: 1.04 }]}>
        {overview}
        {forecast}
        {chart}
        {astro}
      </View>
      <View style={[s.stack, s.flex]}>
        {radar}
        {alerts}
        {details}
        {close}
      </View>
    </View>
  ) : (
    <View>
      {overview}
      <View style={[s.stack, { paddingHorizontal: 9, paddingTop: 12 }]}>
        {alerts}
        {radar}
        {forecast}
        {chart}
        {astro}
        {close}
        {details}
      </View>
    </View>
  );
}
