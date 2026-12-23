import { snapshot, type DataStore } from './select';
import { parseFeed, sources, type Feed } from './xml';
import type { Weather } from './types';

interface Persistence {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<unknown>;
}

const feeds = Object.keys(sources) as Feed[];
const storageKey = (id: Feed) => 'dhmz:v1:' + id;
const file = (id: Feed) => sources[id][0].split('/').pop()!;

export function weatherClient(storage: Persistence, web: boolean, request: typeof fetch = fetch) {
  const store: DataStore = {};
  let boot: Promise<void> | undefined;
  let running: Promise<Weather> | undefined;
  let previousFailures: string[] = [];
  let previousOffline = false;

  async function restore() {
    await Promise.all(feeds.map(async id => {
      try {
        const raw = await storage.getItem(storageKey(id));
        if (!raw) return;
        const { xml, fetched } = JSON.parse(raw);
        if (typeof xml !== 'string' || !Number.isFinite(fetched) || fetched > Date.now() + 300_000) return;
        store[id] = { ...parseFeed(id, xml), fetched };
      } catch {
        // A corrupt feed or disabled browser storage must not block other sources.
      }
    }));
  }

  async function cachedWeather() {
    await (boot ??= restore());
    return snapshot(store, previousFailures, true);
  }

  async function download(id: Feed) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const url = web ? '/dhmz/' + file(id) : sources[id][0];
      const response = await request(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw Error('HTTP ' + response.status);
      const xml = await response.text();
      const parsed = parseFeed(id, xml);
      const prior = store[id];
      if ((parsed.stations?.[0].at ?? 0) < (prior?.stations?.[0].at ?? 0)
          || (parsed.issued ?? '') < (prior?.issued ?? '')
          || (parsed.sent ?? 0) < (prior?.sent ?? 0)) throw Error('Older feed');
      const fetched = Date.now();
      store[id] = { ...parsed, fetched };
      try {
        await storage.setItem(storageKey(id), JSON.stringify({ xml, fetched }));
      } catch {
        // Continue with validated in-memory data when storage is full or unavailable.
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  async function update(force: boolean, onPartial?: (data: Weather) => void) {
    await (boot ??= restore());
    const queue = feeds.filter(id => force || !store[id]
      || previousFailures.includes(file(id)) || Date.now() - store[id]!.fetched >= sources[id][1] * 60_000);
    if (!queue.length) return snapshot(store, previousFailures, previousOffline);
    const failed: string[] = [];
    let successes = 0;
    async function worker() {
      while (queue.length) {
        const id = queue.shift()!;
        try {
          await download(id);
          successes++;
        } catch {
          failed.push(file(id));
        }
        if (id === 'hr') onPartial?.(snapshot(store, [...failed], successes === 0));
      }
    }
    await Promise.all(Array.from({ length: Math.min(queue.length, 5) }, worker));
    previousFailures = failed;
    previousOffline = successes === 0;
    return snapshot(store, failed, previousOffline);
  }

  function loadWeather(force = false, onPartial?: (data: Weather) => void) {
    return running ??= update(force, onPartial).finally(() => { running = undefined; });
  }
  return { cachedWeather, loadWeather };
}
