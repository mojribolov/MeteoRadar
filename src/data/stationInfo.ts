import { getTimes, getMoonTimes, getMoonIllumination } from 'suncalc';
import type { Station } from './types';
import { zagrebDate } from './time';

export function stationSky(st: Station, today = zagrebDate()) {
  if (st.lat == null || st.lon == null || st.eu) return;
  // Anchor at midday, and take lunar events from the UTC days straddling Croatian midnight.
  const noon = new Date(today + 'T12:00:00Z');
  const times = getTimes(noon, st.lat, st.lon);
  const events = [
    getMoonTimes(new Date(noon.getTime() - 86400000), st.lat, st.lon, true),
    getMoonTimes(noon, st.lat, st.lon, true),
  ];
  const event = (what: 'rise' | 'set') =>
    events
      .map((e) => e[what]?.getTime())
      .find((at) => at != null && Number.isFinite(at) && zagrebDate(at) === today);
  const { fraction, phase } = getMoonIllumination(noon);
  const sunrise = times.sunrise.getTime(),
    sunset = times.sunset.getTime();
  if (!Number.isFinite(sunrise) || !Number.isFinite(sunset)) return;
  return { sunrise, sunset, rise: event('rise'), set: event('set'), phase, fraction };
}
export function nearby(st: Station, stations: Station[]) {
  if (st.lat == null || st.lon == null || st.eu) return [];
  const rad = Math.PI / 180,
    lat = st.lat,
    lon = st.lon;
  return stations
    .flatMap((other) => {
      if (other.eu || other.name === st.name || other.lat == null || other.lon == null) return [];
      const a =
        Math.sin(((other.lat - lat) * rad) / 2) ** 2 +
        Math.cos(lat * rad) * Math.cos(other.lat * rad) * Math.sin(((other.lon - lon) * rad) / 2) ** 2;
      const km = 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
      return km <= 100 ? [{ other, km }] : [];
    })
    .sort((a, b) => a.km - b.km)
    .slice(0, 4);
}

const compass = [
  'N',
  'NNE',
  'NE',
  'ENE',
  'E',
  'ESE',
  'SE',
  'SSE',
  'S',
  'SSW',
  'SW',
  'WSW',
  'W',
  'WNW',
  'NW',
  'NNW',
];
export function windFrom(code: string | undefined, hr: boolean) {
  if (!code) return { label: '–' };
  const index = compass.indexOf(code);
  if (index === -1) return { label: code === 'C' ? (hr ? 'Tišina' : 'Calm') : code };
  return {
    label: hr ? code.replace(/S/g, 'J').replace(/N/g, 'S').replace(/E/g, 'I').replace(/W/g, 'Z') : code,
    angle: index * 22.5,
  };
}
