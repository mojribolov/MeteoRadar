import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFrames, periods, product } from '../src/radar/map/timeline';
import { hour, type WmsFrame } from '../src/radar/map/dwd';
import { minute } from '../src/radar/map/opera';
const now = Date.parse('2026-12-24T21:40Z');
const scans = [1435, 130, 100, 55, 40, 25, 10].map((delta) => ({
  at: now - delta * minute,
  url: 'test',
  size: 8192,
}));
const run = Date.parse('2026-12-24T18:00Z');
const model: WmsFrame[] = [3, 4, 5, 6].map((lead) => ({ at: run + lead * hour, run, kind: 'forecast' }));
test('mixed slider preserves the observation gap and switches product only at model hours', () => {
  const mixed = buildFrames('recent', 15, scans, model, [], now);
  assert.deepEqual(mixed, [...scans.slice(1), model[1], model[2]]);
  assert.equal(product(mixed[5]), 'radar');
  assert.equal(product(mixed[6]), 'forecast');
  assert.deepEqual(buildFrames('recent', 30, scans, model, [], now), [
    scans[1],
    scans[2],
    scans[4],
    scans[6],
    model[1],
    model[2],
  ]);
  assert.deepEqual(buildFrames('history', 15, scans, model, [], now), scans);
  assert.deepEqual(buildFrames('recent', 15, [], [], [], now), []);
});
test('date tabs follow Zagreb midnight and remove elapsed or expired forecasts', () => {
  assert.deepEqual(periods(model, now, true), [
    { id: '2026-12-24', title: 'Danas' },
    { id: '2026-12-25', title: 'Sutra' },
  ]);
  assert.deepEqual(buildFrames('2026-12-25', 15, scans, model, [], now), model.slice(2));
  assert.deepEqual(buildFrames('2026-12-24', 15, scans, model, [], now + hour), []);
  assert.deepEqual(periods([{ at: now + hour, kind: 'forecast', run: run - 12 * hour }], now, true), []);
});
test('the satellite timeline is independent from radar and excludes future and expired images', () => {
  const sat: WmsFrame[] = [-26, -11, -8, -2, 1].map((delta) => ({
    kind: 'satellite',
    at: now + delta * hour,
  }));
  assert.deepEqual(buildFrames('satellite', 30, scans, model, sat, now), sat.slice(1, 4));
});
