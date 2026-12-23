import { forecastCondition } from './conditions';
import regions from './regions.json';
import { zagrebDate } from './time';
import type { Day, Language, Station, Weather } from './types';
import type { Feed, FeedData } from './xml';

export type DataStore = Partial<Record<Feed, FeedData & { fetched: number }>>;

export function snapshot(store: DataStore, failed: string[], cached: boolean, now = Date.now()): Weather {
  const hour = 3_600_000;
  const old = (at: number, hours: number) => now - at > hours * hour || at > now + 5 * 60_000;
  const date = zagrebDate(now);
  const stations = [...(store.hr?.stations ?? []), ...(store.eu?.stations ?? [])].map(s => {
    const station = { ...s, stale: old(s.at, s.eu ? 4 : 2) };
    if (!station.eu) {
      const ages = { rain: 27, snow: 26, uv: 2, sea: 15 };
      for (const key of ['rain', 'snow', 'uv', 'sea'] as const) {
        const r = store[key]?.readings?.get(s.name);
        if (r) station[key] = { ...r, stale: old(r.at, ages[key]) };
      }
    }
    return station;
  });
  const forecasts: Day[] = [];
  for (const source of [store.today, store.tomorrow, store.outlook]) {
    if (!source?.forecasts) continue;
    const stale = old(source.fetched, 12) || Boolean(source.issued && source.issued < date);
    for (const f of source.forecasts) {
      // Expired forecasts must not be relabelled "today" after midnight.
      if (f.date >= date) forecasts.push({ ...f, stale });
    }
  }
  const cap = store.alerts;
  const alerts = (cap?.alerts ?? []).filter(a => a.expires > now);
  const alertsStale = !cap?.sent || old(cap.fetched, 0.5) || old(cap.sent, 48)
    || (!alerts.length && zagrebDate(cap.sent) < date);
  return { stations, forecasts, alerts, failed, cached, alertsStale };
}

const labels: Record<string, [string, string]> = {
  Zagreb: ['Zagreb', 'Zagreb'],
  sredisnja: ['Središnja Hrvatska', 'Central Croatia'],
  istocna: ['Istočna Hrvatska', 'Eastern Croatia'],
  gorska: ['Gorska Hrvatska', 'Mountain Croatia'],
  'unutrasnjost Dalmacije': ['Unutrašnjost Dalmacije', 'Inland Dalmatia'],
  'sjeverni Jadran': ['Sjeverni Jadran', 'Northern Adriatic'],
  'srednji Jadran': ['Srednji Jadran', 'Central Adriatic'],
  'juzni Jadran': ['Južni Jadran', 'Southern Adriatic'],
  Kopno: ['Kopno', 'Inland Croatia'],
  More: ['Jadran', 'Adriatic'],
};

export function forecastFor(data: Weather, station: Station, lang: Language): Day[] {
  const region = Object.entries(regions).find(([, names]) => names.includes(station.name))?.[0]
    ?? (station.name === 'Zagreb' ? 'Zagreb' : undefined);
  if (!region) return [];
  const broad = region.endsWith('Jadran') ? 'More' : 'Kopno';
  const days = new Map<string, Day>();
  for (const day of data.forecasts) {
    if (day.region !== region && day.region !== broad) continue;
    const prior = days.get(day.date);
    if (!prior || (prior.stale && !day.stale) || (prior.region === broad && day.region === region)) {
      days.set(day.date, day);
    }
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date))
    .map(d => ({ ...d, condition: forecastCondition(d.code, lang), region: labels[d.region][lang === 'hr' ? 0 : 1] }));
}

export function warningsFor(data: Weather, lang: Language, now = Date.now()) {
  const active = data.alerts.filter(a => a.expires > now);
  const local = active.filter(a => a.language === lang);
  const rank = (s: string) => ['Minor', 'Moderate', 'Severe', 'Extreme'].indexOf(s);
  return (local.length ? local : active).sort((a, b) =>
    rank(b.severity) - rank(a.severity) || a.onset - b.onset);
}

export function nearestStation(stations: Station[], lat: number, lon: number): Station | undefined {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
  const r = Math.PI / 180;
  let best: Station | undefined;
  let distance = 100; // Avoid assigning a Croatian station to a distant GPS fix abroad.
  for (const s of stations) {
    if (s.lat == null || s.lon == null) continue;
    const a = Math.sin((s.lat - lat) * r / 2) ** 2
      + Math.cos(lat * r) * Math.cos(s.lat * r) * Math.sin((s.lon - lon) * r / 2) ** 2;
    const km = 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
    if (km < distance) {
      distance = km;
      best = s;
    }
  }
  return best;
}
