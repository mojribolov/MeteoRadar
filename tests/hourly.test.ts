import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  forecastPlace,
  hourlyClient,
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
      slot('01', 75),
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
