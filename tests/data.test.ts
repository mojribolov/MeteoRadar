import { test } from 'node:test';
import assert from 'node:assert/strict';
import { weatherClient } from '../src/data/cache';
import { forecastCondition } from '../src/data/conditions';
import { forecastFor, nearestStation, snapshot, warningsFor } from '../src/data/select';
import { measurement, zagrebDate } from '../src/data/time';
import { parseFeed } from '../src/data/xml';

// Deliberately small test fixtures, never included by the app.
const now = Date.parse('2026-07-01T10:00:00Z');
const hr = `<Hrvatska><DatumTermin><Datum>01.07.2026</Datum><Termin>12</Termin></DatumTermin>
  <Grad autom="0"><GradIme>Zagreb-Maksimir</GradIme><Lat>45.822</Lat><Lon>16.034 </Lon>
  <Podatci><Temp> 0.0</Temp><Vlaga>-</Vlaga><Tlak>905.0*</Tlak><VjetarBrzina>0</VjetarBrzina>
  <VjetarSmjer>C</VjetarSmjer><Vrijeme>-</Vrijeme></Podatci></Grad></Hrvatska>`;
const forecast = `<VW><metadata><datatime>010726</datatime></metadata><section>
  <param name="datum" value="010726"/><param name="zg_text" value="Test &amp; test"/>
  <station name="Zagreb"><param name="Tmn" value="-2"/><param name="Tmx" value="3"/>
  <param name="vrijeme" value="7"/></station></section></VW>`;
const cap = `<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2"><status>Actual</status><scope>Public</scope>
  <msgType>Alert</msgType><sent>2026-07-01T09:00:00+02:00</sent><info><language>hr</language>
  <event>Test</event><severity>Moderate</severity><area><areaDesc>Regija</areaDesc></area>
  <onset>2026-07-01 15:00:00+02:00</onset><expires>2026-07-01 18:00:00+02:00</expires></info></alert>`;

test('DHMZ time uses Zagreb civil time for Croatia and UTC for Europe', () => {
  assert.equal(measurement('01.07.2026', '12'), now);
  assert.equal(measurement('01.07.2026.', '10', true), now);
  assert.equal(measurement('01.12.2026', '11'), Date.parse('2026-12-01T10:00:00Z'));
  assert.equal(zagrebDate(Date.parse('2026-06-30T22:00:00Z')), '2026-07-01');
  assert.throws(() => measurement('31.02.2026', '10'));
  assert.throws(() => measurement('29.03.2026', '02'));
});

test('missing values, zero, GPS distance, pressure and stale data are distinct', () => {
  const store = { hr: { ...parseFeed('hr', hr), fetched: now } };
  const { stations } = snapshot(store, [], false, now);
  const s = nearestStation(stations, 45.82, 16.03)!;
  assert.equal(s.at, now);
  assert.equal(s.temp, 0);
  assert.equal(s.wind, 0);
  assert.equal(s.pressure, 905);
  assert.equal(s.pressureAtStation, true);
  assert.equal(s.humidity, undefined);
  const automatic = hr.replace('autom="0"', 'autom="1"').replace('<Vlaga>-', '<Vlaga>0');
  assert.equal(parseFeed('hr', automatic).stations![0].humidity, undefined);
  assert.equal(s.condition, undefined);
  assert.equal(s.rain, undefined);
  assert.equal(s.stale, false);
  assert.equal(nearestStation(stations, 0, 0), undefined);
  assert.equal(snapshot(store, [], false, now + 9_000_000).stations[0].stale, true);
  const eu = parseFeed('eu', hr.replaceAll('Hrvatska', 'Europa').replace('12', '10'));
  assert.equal(eu.stations?.[0].at, now);
});

test('empty XML elements keep their positions for UV and sea temperatures', () => {
  const xml = `<UV_indeks><Datum>01.07.2026</Datum>
    <Podatci><Postaja>Postaja</Postaja><Termin>08</Termin><Termin>10</Termin><Termin>12</Termin></Podatci>
    <Podatci><Postaja autom="1">Opatija*</Postaja><Termin/><Termin boja="#ccc">2.1</Termin><Termin>-</Termin></Podatci>
    </UV_indeks>`;
  for (const key of ['uv', 'sea'] as const) {
    const data = parseFeed(key, key === 'uv' ? xml : xml.replaceAll('UV_indeks', 'Temperature_mora'));
    assert.equal(data.readings?.get('Opatija')?.at, now - 7_200_000);
    assert.equal(data.readings?.get('Opatija')?.value, 2.1);
  }
});

test('rain and snow are separate dated observations joined by station name', () => {
  const rain = parseFeed('rain', `<dnevna_oborina><datumtermin><datum>01.07.2026.</datum><termin>8</termin></datumtermin>
    <grad><ime>Zagreb-Maksimir</ime><kolicina>0</kolicina></grad></dnevna_oborina>`);
  const snow = parseFeed('snow', `<visine_snijega><naslov>Visine snijega u Hrvatskoj 01.07.2026 u 08 h</naslov>
    <grad><ime>Zagreb</ime><snijeg>8</snijeg></grad></visine_snijega>`);
  const data = snapshot({
    hr: { ...parseFeed('hr', hr), fetched: now },
    rain: { ...rain, fetched: now }, snow: { ...snow, fetched: now },
  }, [], false, now);
  assert.equal(data.stations[0].rain?.value, 0);
  assert.equal(data.stations[0].rain?.at, now - 14_400_000);
  assert.equal(data.stations[0].snow, undefined);
  assert.equal(snow.readings?.get('Zagreb')?.value, 8);
});

test('forecast selects region, uses source dates, and never invents missing days', () => {
  const store = {
    hr: { ...parseFeed('hr', hr), fetched: now },
    today: { ...parseFeed('today', forecast), fetched: now },
    outlook: { ...parseFeed('outlook', forecast.replace('name="Zagreb"', 'name="hr.izgledi:Kopno2"')
      .replace('datum" value="010726', 'datum" value="030726')), fetched: now },
  };
  const data = snapshot(store, [], false, now);
  const result = forecastFor(data, data.stations[0], 'en');
  assert.deepEqual(result.map(d => d.date), ['2026-07-01', '2026-07-03']);
  assert.deepEqual(result.map(d => d.region), ['Zagreb', 'Inland Croatia']);
  assert.equal(result[0].text, 'Test & test');
  assert.equal(result[0].min, -2);
  assert.equal(result[0].condition, 'Fog and clouds');
  assert.equal(forecastCondition(999), undefined);
  assert.equal(forecastFor(data, { ...data.stations[0], name: 'Paris' }, 'hr').length, 0);
  const later = snapshot(store, [], false, now + 86_400_000);
  assert.equal(later.forecasts.length, 1);
  assert.equal(later.forecasts[0].stale, true);
});

test('CAP respects expiry, time zone, language fallback and official message scope', () => {
  const data = snapshot({ alerts: { ...parseFeed('alerts', cap), fetched: now } }, [], false, now);
  assert.equal(warningsFor(data, 'en', now)[0].onset, Date.parse('2026-07-01T13:00:00Z'));
  assert.equal(warningsFor(data, 'hr', Date.parse('2026-07-01T16:00:00Z')).length, 0);
  assert.equal(data.alertsStale, false);
  assert.throws(() => parseFeed('alerts', cap.replace('Actual', 'Test')));
  assert.equal(snapshot({}, [], true, now).alertsStale, true);
});

test('bad XML, invalid schema and document types are rejected', () => {
  for (const xml of [hr.slice(0, -4), '<html>Unavailable</html>', '<!DOCTYPE x>' + hr]) {
    assert.throws(() => parseFeed('hr', xml));
  }
});

test('network loss, invalid responses and obsolete measurements retain the last good feed', async () => {
  const files = new Map<string, string>();
  const disk = {
    getItem: async (key: string) => files.get(key) ?? null,
    setItem: async (key: string, value: string) => files.set(key, value),
  };
  const offline = async () => { throw Error('offline'); };
  const initial = await weatherClient(disk, true, offline).loadWeather();
  assert.equal(initial.stations.length, 0);
  assert.equal(initial.failed.length, 10);
  let sample = hr;
  let calls = 0;
  const live = weatherClient(disk, true, async path => {
    calls++;
    return path === '/dhmz/hrvatska_n.xml' ? new Response(sample) : new Response('', { status: 503 });
  });
  const [a, b] = await Promise.all([live.loadWeather(), live.loadWeather()]);
  assert.equal(calls, 10);
  assert.equal(a.stations.length, 1);
  assert.equal(b.failed.length, 9);
  assert.equal(a.cached, false);
  for (sample of ['<html/>', hr.replace('01.07.2026', '30.06.2026')]) {
    const bad = await live.loadWeather(true);
    assert.equal(bad.cached, true);
    assert.equal(bad.stations[0].at, now);
  }
  files.set('dhmz:v1:eu', 'corrupt');
  const restarted = weatherClient(disk, true, offline);
  assert.equal((await restarted.cachedWeather()).stations[0].at, now);
  const fallback = await restarted.loadWeather(true);
  assert.equal(fallback.failed.length, 10);
  assert.equal(fallback.cached, true);
  assert.equal(fallback.stations[0].at, now);
});

test('disabling local storage does not prevent display of live data', async () => {
  const denied = async () => { throw Error('Storage disabled'); };
  const client = weatherClient({ getItem: denied, setItem: denied }, false, async path => {
    if (path === 'https://vrijeme.hr/hrvatska_n.xml') return new Response(hr);
    return new Response('', { status: 503 });
  });
  assert.equal((await client.loadWeather()).stations.length, 1);
});

test('station day or night comes from a valid VrijemeZnak suffix only', () => {
  const night = (symbol: string) => {
    const xml = hr.replace('</Podatci>', '<VrijemeZnak>' + symbol + '</VrijemeZnak></Podatci>');
    return parseFeed('hr', xml).stations?.[0].night;
  };
  assert.equal(night('1n'), true);
  assert.equal(night('42'), false);
  assert.equal(night('0n'), undefined);
  assert.equal(night('43n'), undefined);
  assert.equal(night('-'), undefined);
  assert.equal(parseFeed('hr', hr).stations?.[0].night, undefined);
});
