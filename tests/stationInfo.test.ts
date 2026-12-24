import test from 'node:test';
import assert from 'node:assert/strict';
import { nearby, stationSky, windFrom } from '../src/data/stationInfo';
import { zagrebDate } from '../src/data/time';
import type { Station } from '../src/data/types';

const station: Station = { eu: false, name: 'Test A', lat: 45.8, lon: 16, at: 0, stale: false };
test('Astronomical times stay on the selected Croatian date, including clock changes', () => {
  for (const date of ['2026-03-29', '2026-10-25', '2026-12-24']) {
    const events = stationSky(station, date)!;
    for (const time of [events.sunrise, events.sunset, events.rise, events.set]) {
      if (time != null) assert.equal(zagrebDate(time), date);
    }
    assert.ok(events.sunrise < events.sunset);
    assert.ok(events.fraction >= 0 && events.fraction <= 1);
  }
  assert.equal(stationSky({ ...station, lat: undefined }), undefined);
  assert.equal(stationSky({ ...station, eu: true }), undefined);
});
test('Nearby list uses station coordinates and ignores the selected, distant or unlocated posts', () => {
  const b = { ...station, name: 'B', lat: 45.85 };
  const c = { ...station, name: 'C', lat: 46 };
  const result = nearby(station, [station, c, { ...b, lat: undefined }, { ...b, lat: 42 }, b]);
  assert.deepEqual(
    result.map(({ other }) => other.name),
    ['B', 'C'],
  );
  assert.ok(result[0].km > 5 && result[0].km < 6);
});
test('Meteorological directions specify the source of the wind, retaining calm or missing values', () => {
  assert.equal(windFrom('SE', true).label, 'JI');
  assert.equal(windFrom('N', true).label, 'S');
  assert.equal(windFrom('NW', false).label, 'NW');
  assert.equal(windFrom('NW', false).angle, 315);
  assert.equal(windFrom('C', true).label, 'Tišina');
  assert.equal(windFrom(undefined, true).angle, undefined);
});
