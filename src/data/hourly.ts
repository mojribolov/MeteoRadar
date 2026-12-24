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
export type Hourly = {
  hours: Hour[];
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

type Forecast = { issued: number; hours: Hour[] };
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

// Only build an XML tree for the selected location (~20 kB of a 6.6 MB national file).
// Do not interpolate a user-selected name into a regular expression.
export function parsePlace(feed: Feed, place: string): Forecast | undefined {
  const name = place.toUpperCase();
  const pattern = /<grad\s+[^>]{0,240}?\bime=["']([^"']{1,100})["'][^>]{0,240}>/g;
  let match;
  while ((match = pattern.exec(feed.xml))) {
    if (match[1].toUpperCase() !== name) continue;
    const end = feed.xml.indexOf('</grad>', pattern.lastIndex);
    if (end < 0 || end - match.index > 75_000) throw Error('Invalid place');
    const fragment = feed.xml.slice(match.index, end + 7);
    if (XMLValidator.validate(fragment) !== true) throw Error('Invalid place XML');
    const city = parser.parse(fragment).grad;
    if (city?.['@_ime']?.toUpperCase() !== name || !city.dan || city.grad) {
      throw Error('Invalid place data');
    }
    const hours: Hour[] = [];
    let run: number | undefined;
    for (const row of Array.isArray(city.dan) ? city.dan : [city.dan]) {
      // Beyond 72 h the service switches to wider intervals. Never interpolate them.
      const lead = Number(row?.['@_leadtime']);
      if (!Number.isInteger(lead) || lead < 1 || lead > 72) continue;
      let at = measurement(row['@_datum'], row['@_sat']);
      run ??= at - lead * HOUR;
      const expected = run + lead * HOUR;
      // The repeated Croatian autumn 02:00 is uniquely identified by its model lead.
      if (
        at + HOUR === expected &&
        row['@_sat'] === '02' &&
        measurement(row['@_datum'], '03') === at + 2 * HOUR
      )
        at = expected;
      if (at !== expected || at <= (hours[hours.length - 1]?.at ?? 0))
        throw Error('Invalid meteogram sequence');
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
      hours.push(hour);
    }
    if (!hours.length) throw Error('Missing valid hours');
    return { issued: feed.issued, hours };
  }
}

interface Persistence {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
}

function validForecast(value: Forecast) {
  return (
    Number.isFinite(value?.issued) &&
    Array.isArray(value.hours) &&
    value.hours.length > 0 &&
    value.hours.length <= 72 &&
    value.hours.every(
      (h, i) =>
        Number.isFinite(h?.at) &&
        h.at > (value.hours[i - 1]?.at ?? 0) &&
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

export const emptyHourly: Hourly = { hours: [], stale: false, loading: false, failed: false };
export function hourlyClient(
  storage: Persistence,
  web: boolean,
  request: typeof fetch = fetch,
  now = Date.now,
) {
  const memory = new Map<string, Forecast>();
  let feed: Feed | undefined;
  const missing = new Set<string>();
  let refreshAt = 0;
  let pending: Promise<void> | undefined;
  let failed = false;
  const key = (place: string) => 'dhmz:hourly:v1:' + place;

  function view(place: string, loading = false): Hourly {
    const data = memory.get(place);
    const time = now();
    const hours = data?.hours.filter((h) => h.at > time).slice(0, 48) ?? [];
    const stale = !!data && (data.issued < time - 12 * HOUR || data.issued > time + 300_000);
    return { place: data ? place : undefined, issued: data?.issued, hours, stale, loading, failed };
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
      failed = false;
      refreshAt = now() + HOUR;
    } catch {
      failed = true;
      refreshAt = now() + 5 * 60_000;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function load(
    place: string,
    force = false,
    onCached?: (result: Hourly) => void,
  ): Promise<Hourly> {
    if (!memory.has(place) && !missing.has(place)) {
      try {
        const raw = await storage.getItem(key(place));
        const value = raw && JSON.parse(raw);
        if (value && validForecast(value) && value.issued <= now() + 300_000 && !memory.has(place)) {
          memory.set(place, value);
        }
      } catch {
        // App or browser storage may be unavailable.
      }
    }
    const prior = memory.get(place);
    if (prior) onCached?.(view(place, true));
    if (force || now() >= refreshAt || pending) {
      await (pending ??= fetchFeed().finally(() => {
        pending = undefined;
      }));
    }
    if (feed && (!prior || prior.issued !== feed.issued)) {
      if (missing.has(place)) return { ...view(place), failed: !!prior || failed };
      try {
        if (prior && prior.issued > feed.issued) throw Error('Older forecast');
        const parsed = parsePlace(feed, place);
        if (!parsed) {
          missing.add(place);
          return { ...view(place), failed: !!prior || failed };
        }
        memory.set(place, parsed);
        // Only persist the selected forecast, never the multi-megabyte national XML.
        await storage.setItem(key(place), JSON.stringify(parsed)).catch(() => undefined);
      } catch {
        return { ...view(place), failed: true };
      }
    }
    return view(place);
  }
  return { load, view };
}
