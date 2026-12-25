import test from 'node:test';
import assert from 'node:assert/strict';
import {
  initial,
  getPrefs,
  temp,
  wind,
  searchKey,
  formatTime,
  deepLink,
  stationKey,
} from '../src/preferences';
test('Widget links preserve diacritics and ignore other routes', () => {
  assert.deepEqual(deepLink('rasoweather://weather?station=Zagreb-Gri%C4%8D'), {
    tab: 'weather',
    station: 'Zagreb-Grič',
  });
  assert.equal(deepLink('rasoweather://radar')?.tab, 'radar');
  assert.equal(deepLink('https://radar'), undefined);
  assert.equal(deepLink('meteoradar://radar'), undefined);
  assert.equal(deepLink('rasoweather://weather?station=%a'), undefined);
});
test('Settings, units, Croatian dates and station search', () => {
  assert.deepEqual(getPrefs(null), initial);
  assert.equal(temp(0, initial), '0°');
  assert.equal(temp(0, { ...initial, unit: '°F' }), '32°');
  assert.equal(temp(undefined, initial), '–');
  assert.equal(wind(2, initial), '7,2');
  assert.equal(formatTime(Date.parse('2026-12-23T09:00:00Z')), '23.12. 10:00');
  assert.equal(searchKey('Zagreb-Grič'), 'zagreb-gric');
  assert.equal(stationKey({ eu: true, name: 'Zagreb', at: 1, stale: true }), 'eu/Zagreb');
});
