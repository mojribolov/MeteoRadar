/** Optional integration check. Run explicitly, not as part of the offline test suite. */
import { weekFor } from '../src/data/week';
import { emptyHourly, readMeteogram, meteogramUrl, parsePlace, forecastPlace } from '../src/data/hourly';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseFeed, sources, type Feed } from '../src/data/xml';
import { forecastFor, snapshot, type DataStore } from '../src/data/select';

const directory = process.argv[2];
async function read(url: string) {
  if (directory) return readFile(join(directory, new URL(url).pathname.split('/').pop()!));
  const result = await fetch(url, { signal: AbortSignal.timeout(15_000), redirect: 'error' });
  if (!result.ok) throw Error('HTTP ' + result.status);
  return Buffer.from(await result.arrayBuffer());
}

async function check() {
  const store: DataStore = {};
  let hourly: ReturnType<typeof readMeteogram> | undefined;
  const keys: (Feed | 'gif' | 'hourly')[] = [...Object.keys(sources) as Feed[], 'gif', 'hourly'];
  const jobs = await Promise.allSettled(keys.map(async key => {
    if (key === 'hourly') {
      hourly = readMeteogram((await read(meteogramUrl)).toString('utf8'));
      const sample = parsePlace(hourly, 'Zagreb-Maksimir');
      if (!sample?.hours.length) throw Error('Nedostaje prognoza po satima za Zagreb-Maksimir');
      return sample.hours.length + ' h + ' + sample.later.length + ' termina · ' + new Date(sample.issued).toISOString();
    }
    if (key === 'gif') {
      const buf = await read('https://vrijeme.hr/anim_kompozit.gif');
      if (!buf.toString('ascii', 0, 6).startsWith('GIF') || buf.at(-1) !== 59
        || buf.indexOf('NETSCAPE2.0') < 0) throw Error('Nedostaje animirani GIF');
      return buf.readUInt16LE(6) + ' × ' + buf.readUInt16LE(8);
    }
    const buf = await read(sources[key][0]);
    const d = parseFeed(key, buf.toString('utf8'));
    store[key] = { ...d, fetched: Date.now() };
    return d.stations?.length ?? d.forecasts?.length ?? d.readings?.size ?? d.alerts?.length;
  }));
  jobs.forEach((job, i) => {
    if (job.status === 'fulfilled') console.log(keys[i], job.value);
    else {
      console.error(keys[i], job.reason);
      process.exitCode = 1;
    }
  });
  const result = snapshot(store, [], false);
  const local = result.stations.filter(s => !s.eu);
  let matched = 0;
  let complete = 0;
  const missing: string[] = [];
  for (const station of local) {
    const place = forecastPlace(station);
    const model = hourly && place ? parsePlace(hourly, place) : undefined;
    if (model) matched++;
    const days = weekFor(forecastFor(result, station, 'hr'), model ? {
      ...emptyHourly, place, issued: model.issued, samples: model.hours.concat(model.later),
    } : emptyHourly, 'hr');
    if (days.every(day => day.max !== undefined)) complete++;
    if (days.every(day => day.max === undefined)) missing.push(station.name);
    if (station.name === 'Zagreb-Maksimir' && !days[6].model) {
      console.error('Nedostaju termini sedmog dana za Zagreb-Maksimir');
      process.exitCode = 1;
    }
  }
  console.log('S meteogramom', matched, '/', local.length, '· sedam dana', complete, '/', local.length);
  if (missing.length) console.warn('Postaje bez prognoze', missing);
  if (result.alertsStale) console.warn('Aktualnost upozorenja nije potvrđena.');
  if (local.some(s => s.stale)) console.warn('Hrvatska mjerenja su zastarjela.');
}

void check();
