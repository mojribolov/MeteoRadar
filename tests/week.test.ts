import test from 'node:test';
import assert from 'node:assert/strict';
import { weekFor } from '../src/data/week';
import { emptyHourly } from '../src/data/hourly';
import { measurement } from '../src/data/time';

const start = '2026-12-27';
const samples = [1, 7, 13, 19].map((hour, i) => ({
  at: measurement('02.01.2027.', String(hour)),
  temp: [0, -5, 4, 0][i],
  code: i + 1,
  night: i === 0 || i === 3,
}));
const local = { ...emptyHourly, samples, issued: Date.parse(start), place: 'Rijeka' };
const official = { date: '2027-01-02', region: 'Jadran', stale: false, min: 2, max: 8 };

test('seven local dates keep missing days, year boundaries and sampled forecasts distinct', () => {
  const days = weekFor([], local, 'hr', start);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, start);
  assert.equal(days[5].max, undefined);
  const last = days[6];
  assert.equal(last.date, '2027-01-02');
  assert.equal(last.region, 'Rijeka');
  assert.equal(last.min, -5);
  assert.equal(last.max, 4);
  assert.equal(last.code, 3);
  assert.equal(last.condition, 'Umjereno oblačno');
  assert.equal(last.model?.symbolAt, samples[2].at);
  assert.equal(last.model?.samples.length, 4);
  assert.equal(weekFor([], local, 'en', start)[6].condition, 'Partly cloudy');
  assert.equal(
    weekFor([], local, 'hr', '2026-12-26').some((d) => d.model),
    false,
  );
});
test('prefer valid region, replace obsolete forecast only with fresh local data', () => {
  assert.deepEqual(weekFor([official], local, 'hr', start)[6], official);
  const old = { ...official, stale: true };
  assert.ok(weekFor([old], local, 'hr', start)[6].model);
  const cached = { ...local, stale: true, failed: true };
  assert.deepEqual(weekFor([old], cached, 'hr', start)[6], old);
  assert.equal(weekFor([], cached, 'hr', start)[6].stale, true);
  assert.equal(weekFor([], cached, 'hr', start)[6].model?.saved, true);
});
test('no range from isolated terms, no overnight icon substituted for a daytime forecast', () => {
  for (const subset of [
    samples.slice(0, 1),
    samples.slice(1, 3),
    samples.filter((s) => s.night || s.code === 2),
  ]) {
    assert.equal(weekFor([], { ...local, samples: subset }, 'hr', start)[6].model, undefined);
  }
  assert.equal(
    weekFor([], { ...local, samples: samples.map((h) => ({ ...h, night: true })) }, 'hr', start)[6].code,
    undefined,
  );
  assert.equal(weekFor([], emptyHourly, 'hr', start).length, 7);
});
test('seasonal clock changes keep seven consecutive calendar dates in Zagreb', () => {
  for (const [first, last] of [
    ['2026-03-26', '2026-04-01'],
    ['2026-10-23', '2026-10-29'],
  ]) {
    const days = weekFor([], emptyHourly, 'hr', first);
    assert.equal(days[6].date, last);
    assert.equal(new Set(days.map((d) => d.date)).size, 7);
  }
});
