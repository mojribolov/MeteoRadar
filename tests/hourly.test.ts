import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  forecastPlace,
  hourlyClient,
  mapPlaces,
  meteogramUrl,
  parsePlace,
  readMeteogram,
} from '../src/data/hourly';

// Synthetic, deliberately small parser cases. No sample values ship in the app.
const date = '24.12.2026.';
const now = Date.parse('2026-12-24T05:30:00Z');
const hour = 3600_000;
const place = 'Zagreb-Maksimir';
const slot = (h: string, lead: number, temp = '0.0', code = '3n', prob = '0', wind = 'NE2') =>
  '<dan datum="' +
  date +
  '" sat="' +
  h +
  '" leadtime="' +
  lead +
  '"><t_2m>' +
  temp +
  '</t_2m><simbol>' +
  code +
  '</simbol><vjetar>' +
  wind +
  '</vjetar><vjerojatnost>' +
  prob +
  '</vjerojatnost></dan>';
const town = (name: string, xml: string) =>
  '<grad ime="' + name + '" code="' + name + '">' + xml + '</grad>';
const header = '<sedamdana><izmjena run="00">Zadnja izmjena 24.12.2026. u 04:23.</izmjena>';
const source =
  header +
  town(
    'ZAGREB-MAKSIMIR',
    slot('06', 5) +
      slot('07', 6) +
      slot('08', 7, '-2.7', '42', '80', 'C0') +
      slot('09', 8, '-') +
      slot('10', 9, '4', '99', '105', 'X2') +
      slot('04', 75).replace(date, '27.12.2026.'),
  ) +
  town('ZRAČNA LUKA PULA', slot('07', 6, '9')) +
  '</sedamdana>';

function storage() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => values.set(key, value),
  };
}

test('hourly symbols, model places, probabilities, category wind and missing values stay distinct', () => {
  const file = readMeteogram(source);
  assert.equal(file.issued, Date.parse('2026-12-24T03:23:00Z'));
  const airport = forecastPlace({ name: 'Pula-aerodrom', eu: false })!;
  assert.equal(airport, 'Zračna luka Pula');
  assert.equal(forecastPlace({ name: place, eu: true }), undefined);
  assert.equal(forecastPlace({ name: 'Zagreb-Grič', eu: false }), 'Zagreb-Grič');
  assert.equal(parsePlace(file, 'Pula'), undefined);
  assert.equal(parsePlace(file, airport)?.hours[0].temp, 9);
  const items = parsePlace(file, place)!.hours;
  assert.equal(items.length, 4);
  assert.deepEqual(items[1], {
    at: Date.parse('2026-12-24T06:00:00Z'),
    temp: 0,
    code: 3,
    night: true,
    probability: 0,
    direction: 'NE',
  });
  assert.equal(items[2].direction, 'C');
  assert.equal(items[2].night, false);
  assert.equal(items[2].probability, 80);
  assert.equal(items[2].temp, -2.7);
  assert.equal(items[2].wind, undefined);
  assert.deepEqual(items[3], { at: Date.parse('2026-12-24T09:00:00Z'), temp: 4 });
});

test('missing time, invalid XML and inconsistent hourly steps do not pass validation', () => {
  for (const corrupt of [
    '<html/>',
    source.slice(0, -2),
    '<!DOCTYPE test>' + source,
    source.replace('04:23', '25:11'),
  ]) {
    assert.throws(() => readMeteogram(corrupt));
  }
  for (const corrupt of [source.replace('</dan>', ''), source.replace('sat="08"', 'sat="11"')]) {
    assert.throws(() => parsePlace(readMeteogram(corrupt), place));
  }
});

test('Zagreb local timestamps skip spring clock change and disambiguate both autumn hours', () => {
  const times = (day: string, local: string[]) => {
    const xml = (
      header +
      town('A', local.map((h, i) => slot(h, i + 1)).join('')) +
      '</sedamdana>'
    ).replaceAll(date, day);
    return parsePlace(readMeteogram(xml), 'A')!.hours.map((h) => h.at);
  };
  const spring = times('29.03.2026.', ['01', '03', '04']);
  const autumn = times('25.10.2026.', ['02', '02', '03']);
  for (const sequence of [spring, autumn]) {
    assert.equal(sequence[1] - sequence[0], hour);
    assert.equal(sequence[2] - sequence[1], hour);
  }
});

test('one download across places, older data rejected, saved hours survive a failed reload and expire', async () => {
  const disk = storage();
  let time = now,
    count = 0,
    content = source;
  const client = hourlyClient(
    disk,
    true,
    async (path) => {
      assert.equal(path, '/dhmz/7d_graf_i_simboli.xml');
      count++;
      return new Response(content);
    },
    () => time,
  );
  const [a, b] = await Promise.all([client.load(place), client.load('Zračna luka Pula')]);
  assert.equal(count, 1);
  assert.equal(a.hours.length, 3);
  assert.equal(a.hours[0].at, Date.parse('2026-12-24T06:00:00Z'));
  assert.equal(b.hours[0].temp, 9);
  assert.equal((await client.load('Unsupported')).hours.length, 0);
  assert.equal(count, 1);
  assert.equal(disk.values.size, 2);
  assert.ok([...disk.values.values()].every((row) => !row.includes('<grad')));
  for (content of [source.replace('04:23', '04:22'), source.replace('04:23', '18:30'), '<html/>']) {
    const bad = await client.load(place, true);
    assert.equal(bad.failed, true);
    assert.equal(bad.issued, a.issued);
  }
  const offline = hourlyClient(
    disk,
    false,
    async (path) => {
      assert.equal(path, meteogramUrl);
      throw Error('offline');
    },
    () => time,
  );
  const cached = await offline.load(place);
  assert.equal(cached.failed, true);
  assert.equal(cached.stale, false);
  assert.deepEqual(cached.hours, a.hours);
  time += 12 * hour;
  assert.equal(offline.view(place).stale, true);
  assert.equal(offline.view(place).hours.length, 0);
});

test('only the next 48 full hours are visible even when all 72 hours are present', async () => {
  const rows = Array.from({ length: 72 }, (_, i) => {
    const local = i + 2;
    const day = String(24 + Math.floor(local / 24)) + '.12.2026.';
    return slot(String(local % 24).padStart(2, '0'), i + 1).replace(date, day);
  }).join('');
  const source = header + town('ZAGREB-MAKSIMIR', rows) + '</sedamdana>';
  const denied = async () => {
    throw Error('Storage disabled');
  };
  const client = hourlyClient(
    { getItem: denied, setItem: denied },
    false,
    async () => new Response(source),
    () => now,
  );
  const local = await client.load(place);
  assert.equal(local.hours.length, 48);
  assert.equal(local.hours[0].at, Date.parse('2026-12-24T06:00:00Z'));
  assert.equal(local.hours[47].at, Date.parse('2026-12-26T05:00:00Z'));
  assert.equal(local.failed, false);
});

test('all model times include past points and three- and six-hour samples only as published', async () => {
  const leads = [
    ...Array.from({ length: 78 }, (_, i) => i + 1),
    ...Array.from({ length: 18 }, (_, i) => 81 + i * 3),
    ...Array.from({ length: 6 }, (_, i) => 138 + i * 6),
  ];
  const rows = leads
    .map((lead) => {
      const local = lead + 1;
      return slot(String(local % 24).padStart(2, '0'), lead).replace(
        date,
        24 + Math.floor(local / 24) + '.12.2026.',
      );
    })
    .join('');
  const xml = header + town('ZAGREB-MAKSIMIR', rows) + '</sedamdana>';
  const parsed = parsePlace(readMeteogram(xml), place)!;
  assert.equal(parsed.hours.length, 72);
  assert.equal(parsed.later.length, 30);
  const start = Date.parse('2026-12-24T00:00:00Z');
  const client = hourlyClient(
    storage(),
    true,
    async () => new Response(xml),
    () => start + 70 * hour,
  );
  const result = await client.load(place);
  assert.deepEqual(
    result.samples.map((sample) => (sample.at - start) / hour),
    leads,
  );
  assert.deepEqual(
    result.hours.map((sample) => (sample.at - start) / hour),
    [71, 72],
  );
  assert.deepEqual(client.view('No match').samples, []);
});

test('legacy offline forecast reuses all hours then fills missing outlook on the same issue', async () => {
  const disk = storage();
  const key = 'dhmz:hourly:v1:' + place;
  const { issued, hours, later } = parsePlace(readMeteogram(source), place)!;
  assert.equal(later.length, 1);
  assert.equal(later[0].at, Date.parse('2026-12-27T03:00:00Z'));
  disk.values.set(key, JSON.stringify({ issued, hours }));
  const offline = async () => {
    throw Error('offline');
  };
  let online = false;
  const client = hourlyClient(
    disk,
    true,
    async () => (online ? new Response(source) : offline()),
    () => now,
  );
  const first = await client.load(place);
  assert.equal(first.failed, true);
  assert.deepEqual(first.samples, hours);
  online = true;
  const updated = await client.load(place, true);
  assert.equal(updated.failed, false);
  assert.equal(updated.issued, issued);
  assert.deepEqual(updated.samples, hours.concat(later));
  assert.deepEqual(updated.hours, first.hours);
  const restart = hourlyClient(disk, true, offline, () => now);
  assert.deepEqual((await restart.load(place)).samples, updated.samples);
});

test('invalid and duplicated later rows are skipped without changing valid hourly data', () => {
  const outlook = slot('04', 75).replace(date, '27.12.2026.');
  const xml = source.replace(
    outlook,
    [
      slot('10', 74).replace(date, '27.12.2026.'),
      outlook,
      outlook,
      slot('25', 76).replace(date, '27.12.2026.'),
      slot('06', 77, '-').replace(date, '27.12.2026.'),
      slot('01', 168).replace(date, '31.12.2026.'),
      slot('07', 174).replace(date, '31.12.2026.'),
    ].join(''),
  );
  const parsed = parsePlace(readMeteogram(xml), place)!;
  assert.equal(parsed.hours.length, 4);
  assert.deepEqual(
    parsed.later.map((h) => h.at),
    [Date.parse('2026-12-27T03:00:00Z'), Date.parse('2026-12-31T00:00:00Z')],
  );
});

test('sparse forecast offsets follow elapsed time across both Zagreb clock changes', () => {
  for (const [first, local, last, expected] of [
    ['26.03.2026.', '02', '29.03.2026.', '2026-03-29T01:00:00Z'],
    ['22.10.2026.', '03', '25.10.2026.', '2026-10-25T01:00:00Z'],
  ]) {
    const later = last.startsWith('29') ? '03' : '02';
    const rows = slot(local, 1).replace(date, first) + slot(later, 73).replace(date, last);
    const parsed = parsePlace(readMeteogram(header + town('A', rows) + '</sedamdana>'), 'A')!;
    assert.equal(parsed.later[0].at, Date.parse(expected));
    assert.equal(parsed.later[0].at - parsed.hours[0].at, 72 * hour);
  }
});

test('radar only maps distinct Croatian model places with fresh, valid station coordinates', () => {
  const base = { name: place, lat: 45.822, lon: 16.034, stale: false, eu: false, at: now };
  const places = mapPlaces([
    base,
    { ...base },
    { ...base, name: 'Pula-aerodrom', lat: 44.896, lon: 13.932 },
    { ...base, eu: true, name: 'Foreign' },
    { ...base, stale: true, name: 'Old' },
    { ...base, lat: NaN, name: 'Invalid' },
    { ...base, lon: undefined, name: 'Missing' },
    { ...base, lat: 0, lon: 0, name: 'Origin' },
  ]);
  assert.deepEqual(places, [
    { name: place, lat: 45.822, lon: 16.034 },
    { name: 'Zračna luka Pula', lat: 44.896, lon: 13.932 },
  ]);
  assert.equal(
    mapPlaces(Array.from({ length: 140 }, (_, i) => ({ ...base, name: String(i) }))).length,
    128,
  );
});

test('one shared download, no map writes, valid hourly times and no stale or cancelled results', async () => {
  const disk = storage();
  let requests = 0;
  let time = now;
  const xml = source.replace(
    '</sedamdana>',
    town('MALFORMED', slot('07', 6) + slot('10', 7)) + town('RIJEKA', slot('07', 6)) + '</sedamdana>',
  );
  const client = hourlyClient(
    disk,
    false,
    async () => {
      requests++;
      return new Response(xml);
    },
    () => time,
  );
  const targets = [place, 'Zračna luka Pula', 'Pula', 'Rijeka', 'Malformed'].map((name) => ({
    name,
    lat: 45,
    lon: 16,
  }));
  assert.equal(await client.loadMap([]), undefined);
  assert.equal(requests, 0);
  const [active, mapped] = await Promise.all([client.load(place), client.loadMap(targets)]);
  assert.equal(requests, 1);
  assert.equal(mapped?.issued, active.issued);
  assert.deepEqual(
    mapped?.places.map((p) => p.name),
    [place, 'Zračna luka Pula', 'Rijeka'],
  );
  assert.deepEqual(
    mapped?.places[0].hours,
    active.samples.filter((h) => h.at > time && h.at <= time + 72 * hour),
  );
  assert.equal(mapped?.places[0].hours[0].night, true);
  assert.equal(mapped?.places[0].hours[1].probability, 80);
  assert.equal(mapped?.places[0].hours[1].direction, 'C');
  assert.equal(disk.values.size, 1);
  assert.deepEqual(client.view('Rijeka').hours, []);
  assert.equal(await client.loadMap(targets, undefined, mapped), mapped);
  const controller = new AbortController();
  const cancelled = client.loadMap(targets, controller.signal);
  setTimeout(() => controller.abort(), 0);
  assert.equal(await cancelled, undefined);
  assert.equal(requests, 1);
  time += 12 * hour;
  assert.equal(await client.loadMap(targets, undefined, mapped), undefined);
});

test('radar stops at the 72nd upcoming hour, independently of the shorter home strip', async () => {
  const rows = Array.from({ length: 85 }, (_, i) => {
    const local = i + 2;
    const day = String(24 + Math.floor(local / 24)) + '.12.2026.';
    return slot(String(local % 24).padStart(2, '0'), i + 1).replace(date, day);
  }).join('');
  const xml = header + town('ZAGREB-MAKSIMIR', rows) + '</sedamdana>';
  const disk = storage();
  const later = now + 5 * hour;
  const client = hourlyClient(
    disk,
    true,
    async () => new Response(xml),
    () => later,
  );
  const data = await client.loadMap([{ name: place, lat: 45.82, lon: 16.03 }]);
  const hours = data!.places[0].hours;
  assert.equal(hours.length, 72);
  assert.ok(hours.every((h, i) => h.at === (Math.floor(later / hour) + i + 1) * hour));
  assert.equal(disk.values.size, 0);
});
