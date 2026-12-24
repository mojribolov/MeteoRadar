import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { measurement } from './time';
import type { Station } from './types';

export type Hour = {
  at: number;
  temp: number;
  code?: number;
  night?: boolean;
  probability?: number;
  direction?: string;
  wind?: number;
};
type MapPlace = { name: string; lat: number; lon: number };
export type MapForecast = { issued: number; places: (MapPlace & { hours: Hour[] })[] };
export type Hourly = {
  /** Upcoming hourly strip only. */
  hours: Hour[];
  /** Original model times including elapsed slots and the coarser outlook. */
  samples: Hour[];
  place?: string;
  issued?: number;
  stale: boolean;
  loading: boolean;
  failed: boolean;
};

const HOUR = 3_600_000;
const LIMIT = 8_000_000;
const filename = '7d_graf_i_simboli.xml';
export const meteogramUrl = 'https://meteo.hr/' + filename;

const aliases = new Map([
  ['RC Bilogora', 'Bilogora'],
  ['RC Puntijarka', 'Puntijarka'],
  ['RC Gradište (kod Županje)', 'Gradište'],
  ['RC Osijek-Čepin', 'Osijek'],
  ['Parg-Čabar', 'Čabar'],
  ['Split-Marjan', 'Split'],
  ['Vukovar-Grabovo', 'Vukovar'],
  ['Crni Lug - NP Risnjak', 'NP Risnjak - Crni Lug'],
]);

// The display name is the model location, which may differ from the measuring station.
export function forecastPlace(station: Pick<Station, 'name' | 'eu'>) {
  if (station.eu) return;
  return aliases.get(station.name) ?? station.name.replace(/^(.+)-aerodrom$/, 'Zračna luka $1');
}

// Labels identify model locations. Coordinates remain the reporting station's.
export function mapPlaces(stations: Station[] = []): MapPlace[] {
  const places = new Map<string, MapPlace>();
  for (const station of stations) {
    const { lat, lon } = station;
    const name = forecastPlace(station);
    if (
      !name ||
      station.stale ||
      lat == null ||
      lon == null ||
      !(lat >= 42 && lat <= 47 && lon >= 13 && lon <= 20)
    )
      continue;
    const key = name.toUpperCase();
    if (!places.has(key)) places.set(key, { name, lat, lon });
    if (places.size === 128) break;
  }
  return [...places.values()];
}

type Forecast = { issued: number; hours: Hour[]; later: Hour[] };
type Feed = { issued: number; xml: string };
const parser = new XMLParser({ ignoreAttributes: false, parseTagValue: false, processEntities: false });

export function readMeteogram(xml: string): Feed {
  if (xml.length > LIMIT || xml.includes('<!') || !xml.trimEnd().endsWith('</sedamdana>')) {
    throw Error('Invalid meteogram');
  }
  const header =
    /^\s*(?:<\?xml[^>]+>\s*)?<sedamdana>\s*<izmjena\b[^>]*>[^<]*?(\d{1,2}\.\d{1,2}\.\d{4}\.)\s+u\s+(\d\d):([0-5]\d)\.?\s*<\/izmjena>/.exec(
      xml.slice(0, 512),
    );
  if (!header || !xml.includes('<grad ')) throw Error('Missing issue time or places');
  const issued = measurement(header[1], header[2]) + Number(header[3]) * 60_000;
  return { xml, issued };
}

// The map and the single-place forecast share one scanner. No per-city scan
// of the national file and no persistent index or cache of map locations.
function* locations(feed: Feed) {
  const pattern = /<grad\s+[^>]{0,240}?\bime=["']([^"']{1,100})["'][^>]{0,240}>/g;
  let match;
  while ((match = pattern.exec(feed.xml))) {
    yield { name: match[1].toUpperCase(), start: match.index, body: pattern.lastIndex };
  }
}

export function parsePlace(feed: Feed, place: string): Forecast | undefined {
  const name = place.toUpperCase();
  for (const match of locations(feed)) {
    if (match.name === name) return parseFragment(feed, match);
  }
}

function parseFragment(
  feed: Feed,
  { name, start, body }: { name: string; start: number; body: number },
): Forecast {
  const end = feed.xml.indexOf('</grad>', body);
  if (end < 0 || end - start > 75_000) throw Error('Invalid place');
  const fragment = feed.xml.slice(start, end + 7);
  if (XMLValidator.validate(fragment) !== true) throw Error('Invalid place XML');
  const city = parser.parse(fragment).grad;
  if (city?.['@_ime']?.toUpperCase() !== name || !city.dan || city.grad) {
    throw Error('Invalid place data');
  }
  const hours: Hour[] = [];
  const later: Hour[] = [];
  let run: number | undefined;
  for (const row of Array.isArray(city.dan) ? city.dan : [city.dan]) {
    // Keep every published time through day seven, without synthesising missing hours.
    if (!/^\d{1,3}$/.test(row?.['@_leadtime'])) continue;
    const lead = Number(row['@_leadtime']);
    if (lead < 1 || lead > 168) continue;
    const coarse = lead > 72;
    let at: number;
    try {
      at = measurement(row['@_datum'], row['@_sat']);
    } catch (error) {
      if (coarse) continue;
      throw error;
    }
    run ??= at - lead * HOUR;
    const expected = run + lead * HOUR;
    // The repeated Croatian autumn 02:00 is uniquely identified by its model lead.
    if (
      at + HOUR === expected &&
      row['@_sat'] === '02' &&
      measurement(row['@_datum'], '03') === at + 2 * HOUR
    )
      at = expected;
    const previous = later[later.length - 1] ?? hours[hours.length - 1];
    if (at !== expected || at <= (previous?.at ?? 0)) {
      // A bad outlook row must not invalidate an otherwise usable hourly forecast.
      if (coarse) continue;
      throw Error('Invalid meteogram sequence');
    }
    if (!/^[+-]?\d+(?:\.\d+)?$/.test(row.t_2m)) continue;
    const temp = Number(row.t_2m);
    if (temp < -95 || temp > 65) continue;
    const hour: Hour = { at, temp };
    const symbol = /^(\d{1,2})(n?)$/.exec(row.simbol);
    if (symbol && +symbol[1] >= 1 && +symbol[1] <= 42) {
      hour.code = +symbol[1];
      hour.night = symbol[2] === 'n';
    }
    if (/^\d{1,3}$/.test(row.vjerojatnost) && +row.vjerojatnost <= 100) {
      hour.probability = +row.vjerojatnost;
    }
    // The number encodes a category of wind strength, not a velocity in m/s.
    const wind = /^(?:((?:N|S)?[EW]|N|S)[1-4]|(C)0)$/.exec(row.vjetar);
    if (wind) hour.direction = wind[1] || wind[2];
    if (coarse) later.push(hour);
    else hours.push(hour);
  }
  if (!hours.length) throw Error('Missing valid hours');
  return { issued: feed.issued, hours, later };
}

// Yield between small batches so opening the radar never has to wait for
// every city to parse. Cancellation leaves the shared XML download intact.
async function mapSamples(feed: Feed, places: MapPlace[], time: number, signal?: AbortSignal) {
  const wanted = new Map(places.map((place) => [place.name.toUpperCase(), place]));
  const result: MapForecast = { issued: feed.issued, places: [] };
  const until = time + 72 * HOUR;
  let batch = 0;
  let started = 0;
  for (const match of locations(feed)) {
    if (batch >= 2 || Date.now() - started >= 6) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      started = Date.now();
      batch = 0;
    }
    if (signal?.aborted) return;
    const place = wanted.get(match.name);
    if (!place) continue;
    batch++;
    wanted.delete(match.name);
    try {
      const location = parseFragment(feed, match);
      const hours = location.hours.concat(location.later).filter((h) => h.at > time && h.at <= until);
      if (hours.length) result.places.push({ ...place, hours });
    } catch {
      // Discard a malformed location independently of the rest of the map.
    }
    if (!wanted.size) break;
  }
  return result.places.length ? result : undefined;
}

interface Persistence {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
}

function validRows(rows: Hour[], after = 0) {
  return (
    Array.isArray(rows) &&
    rows.every(
      (h, i) =>
        Number.isFinite(h?.at) &&
        h.at > (rows[i - 1]?.at ?? after) &&
        Number.isFinite(h.temp) &&
        h.temp >= -95 &&
        h.temp <= 65 &&
        (h.probability === undefined ||
          (Number.isInteger(h.probability) && h.probability >= 0 && h.probability <= 100)) &&
        (h.code === undefined || (Number.isInteger(h.code) && h.code >= 1 && h.code <= 42)) &&
        (h.night === undefined || typeof h.night === 'boolean') &&
        (h.direction === undefined || /^(?:[NS]?[EW]|N|S|C)$/.test(h.direction)),
    )
  );
}

// The original v1 cache only stored the first 72 hours. Reuse them while offline.
function restoreForecast(value: Forecast): Forecast | undefined {
  if (
    !Number.isFinite(value?.issued) ||
    !value.hours?.length ||
    value.hours.length > 72 ||
    !validRows(value.hours)
  )
    return;
  const { issued, hours, later } = value;
  const validLater = later?.length <= 96 && validRows(later, hours[hours.length - 1].at);
  return { issued, hours, later: validLater ? later : [] };
}

export const emptyHourly: Hourly = {
  hours: [],
  samples: [],
  stale: false,
  loading: false,
  failed: false,
};
export function hourlyClient(
  storage: Persistence,
  web: boolean,
  request: typeof fetch = fetch,
  now = Date.now,
) {
  const memory = new Map<string, Forecast>();
  let feed: Feed | undefined;
  const missing = new Set<string>();
  const checked = new Set<string>();
  let refreshAt = 0;
  let pending: Promise<void> | undefined;
  let failed = false;
  const key = (place: string) => 'dhmz:hourly:v1:' + place;

  function view(place: string, loading = false): Hourly {
    const data = memory.get(place);
    const time = now();
    const hours = data?.hours.filter((h) => h.at > time).slice(0, 48) ?? [];
    const stale = !!data && (data.issued < time - 12 * HOUR || data.issued > time + 300_000);
    const samples = data ? data.hours.concat(data.later) : [];
    return {
      place: data ? place : undefined,
      issued: data?.issued,
      hours,
      samples,
      stale,
      loading,
      failed,
    };
  }

  async function fetchFeed() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20_000);
    try {
      const url = web ? '/dhmz/' + filename : meteogramUrl;
      const response = await request(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok || Number(response.headers.get('content-length')) > LIMIT) throw Error('HTTP');
      const next = readMeteogram(await response.text());
      if (next.issued > now() + 300_000 || next.issued < (feed?.issued ?? 0)) throw Error('Issue time');
      feed = next;
      missing.clear();
      checked.clear();
      failed = false;
      refreshAt = now() + HOUR;
    } catch {
      failed = true;
      refreshAt = now() + 5 * 60_000;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function load(place: string, force = false, onCached?: (result: Hourly) => void): Promise<Hourly> {
    if (!memory.has(place) && !missing.has(place)) {
      try {
        const raw = await storage.getItem(key(place));
        const value = raw && restoreForecast(JSON.parse(raw));
        if (value && value.issued <= now() + 300_000 && !memory.has(place)) {
          memory.set(place, value);
        }
      } catch {
        // App or browser storage may be unavailable.
      }
    }
    const prior = memory.get(place);
    if (prior) onCached?.(view(place, true));
    await ensureFeed(force);
    if (feed && (!prior || prior.issued !== feed.issued || (!prior.later.length && !checked.has(place)))) {
      if (missing.has(place)) return { ...view(place), failed: !!prior || failed };
      try {
        if (prior && prior.issued > feed.issued) throw Error('Older forecast');
        const parsed = parsePlace(feed, place);
        if (!parsed) {
          missing.add(place);
          return { ...view(place), failed: !!prior || failed };
        }
        checked.add(place);
        memory.set(place, parsed);
        // Only persist the selected forecast, never the multi-megabyte national XML.
        await storage.setItem(key(place), JSON.stringify(parsed)).catch(() => undefined);
      } catch {
        return { ...view(place), failed: true };
      }
    }
    return view(place);
  }
  function ensureFeed(force = false) {
    if (!force && now() < refreshAt) return pending;
    return (pending ??= fetchFeed().finally(() => {
      pending = undefined;
    }));
  }

  async function loadMap(
    places: MapPlace[],
    signal?: AbortSignal,
    previous?: MapForecast,
  ): Promise<MapForecast | undefined> {
    if (!places.length || signal?.aborted) return;
    await ensureFeed();
    const time = now();
    const source = feed;
    if (!source || source.issued < time - 12 * HOUR || source.issued > time + 300_000 || signal?.aborted)
      return;
    if (previous?.issued === source.issued) return previous;
    const result = await mapSamples(source, places, time, signal);
    if (source.issued === feed?.issued && source.issued >= now() - 12 * HOUR && !signal?.aborted)
      return result;
  }
  return { load, view, loadMap };
}
