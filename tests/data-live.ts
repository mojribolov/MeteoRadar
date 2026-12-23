/** Optional integration check. Run explicitly, not as part of the offline test suite. */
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
  const keys: (Feed | 'gif')[] = [...Object.keys(sources) as Feed[], 'gif'];
  const jobs = await Promise.allSettled(keys.map(async key => {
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
  const missing = local.filter(s => !forecastFor(result, s, 'hr').length);
  if (missing.length) console.warn('Postaje bez prognoze', missing.map(s => s.name));
  if (result.alertsStale) console.warn('Aktualnost upozorenja nije potvrđena.');
  if (local.some(s => s.stale)) console.warn('Hrvatska mjerenja su zastarjela.');
}

void check();
