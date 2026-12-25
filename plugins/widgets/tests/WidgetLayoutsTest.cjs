// Verify the actual Android resources produced by Expo. Does not require a device.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { XMLValidator } = require('fast-xml-parser');

const res = process.argv[2] || path.join(__dirname, '../../../android/app/src/main/res');
function read(dir, name) {
  const file = path.join(res, dir, name + '.xml');
  const xml = fs.readFileSync(file, 'utf8');
  assert.equal(XMLValidator.validate(xml), true, file);
  assert.doesNotMatch(xml, /undefined|@layout\/mr_initial/, file);
  return xml;
}

const ids = xml => [...xml.matchAll(/@\+id\/(mr_\w+)/g)].map(m => m[1]);
const daily = ['forecastclock', 'details', 'overview'];

function checkVariant(kind, name, count) {
  const steady = read('layout', name);
  const motion = read('layout', name + '_motion');
  assert.doesNotMatch(steady, /<ViewFlipper|android:autoStart|_motion"/);
  for (const xml of [steady, motion]) {
    assert.doesNotMatch(xml, /@string\/mr_(sample|example)|mr_preview_scope/);
    assert.doesNotMatch(xml, /@\+id\/mr_(stamp|region)"/);
    assert.equal(new Set(ids(xml)).size, ids(xml).length, name);
    for (let i = 0; i < 7; i++) {
      for (const field of ['day', 'symbol', 'range']) {
        const exists = i < count || (kind === 'small' && field === 'range' && i === 0);
        assert.equal(ids(xml).includes('mr_' + field + i), exists, name + ' ' + field + i);
      }
    }
    if (kind === 'forecastclock' && count === 4) {
      assert.ok(xml.indexOf('id/mr_day0"') < xml.indexOf('id/mr_range0"'));
      assert.ok(xml.indexOf('id/mr_range0"') < xml.indexOf('id/mr_symbol0"'));
    }
  }
  const moving = [...motion.matchAll(/<ViewFlipper ([^>]+)>([\s\S]*?)<\/ViewFlipper>/g)];
  assert.equal(moving.length, count + 1, name);
  for (const [, attrs, children] of moving) {
    const key = attrs.match(/id\/(mr_(?:icon|symbol\d))_motion"/)?.[1];
    assert.ok(key, attrs);
    assert.match(attrs, /android:autoStart="true"/);
    assert.match(attrs, /android:inAnimation="@android:anim\/fade_in"/);
    assert.match(attrs, /android:outAnimation="@android:anim\/fade_out"/);
    assert.ok(Number(attrs.match(/android:flipInterval="(\d+)"/)?.[1]) >= 900);
    assert.equal((children.match(/<ImageView /g) || []).length, 4);
    assert.deepEqual(ids(children), [key, key + '_f1', key + '_f2', key + '_f3']);
  }
  assert.deepEqual(ids(motion).filter(key => !/_(?:motion|f[1-3])$/.test(key)), ids(steady));
}

const { expo } = require('../../../app.json');
assert.equal(expo.scheme, 'rasoweather');
assert.equal(expo.android.package, 'hr.rasodigital.rasoweather');
assert.match(read('drawable', 'mr_dark'), /#185180.*#0A1C32/);
for (const action of ['settings', 'refresh']) {
  assert.match(read('drawable', 'mr_' + action), /#80DFFF/);
  assert.match(read('drawable', 'mr_' + action + '_ink'), /#185180/);
}
const kinds = ['small', 'clock', 'forecastclock', 'details', 'overview', 'radar'];
for (const kind of kinds) {
  const name = 'mr_' + kind;
  const provider = read('xml', name);
  assert.ok(provider.includes('android:configure="' + expo.android.package + '.widgets.WidgetSetup"'));
  assert.ok(provider.includes('android:widgetFeatures="reconfigurable"'));
  assert.ok(provider.includes('android:resizeMode="horizontal|vertical"'));
  assert.ok(provider.includes(`android:initialLayout="@layout/${name}"`), name);
  assert.ok(provider.includes(`android:previewLayout="@layout/${name}_preview"`), name);
  assert.ok(provider.includes(`android:previewImage="@drawable/${name}_preview"`), name);

  const actual = read('layout', name);
  const preview = read('layout', name + '_preview');
  assert.doesNotMatch(actual, /@string\/mr_(sample|example)|mr_preview_scope/);
  assert.match(actual, /@string\/mr_loading/);
  assert.match(preview, /@string\/mr_sample_(station|radar)/);
  assert.doesNotMatch(actual, /@\+id\/mr_(stamp|region)"/);
  if (kind === 'radar' || kind === 'overview') {
    assert.ok(actual.indexOf('id/mr_radar_stamp"') < actual.indexOf('id/mr_map"'));
    assert.match(actual, /@\+id\/mr_radar_stamp/);
  }
  if (kind !== 'radar') {
    assert.match(preview, /@drawable\/mr_partly/);
    assert.match(preview, /#FFD058/);
    assert.match(actual, /@\+id\/mr_icon/);
  }
  assert.match(read('drawable', name + '_preview'), /<vector/);
  for (const [, icon] of preview.matchAll(/@drawable\/(mr_\w+)/g)) read('drawable', icon);
  assert.deepEqual(ids(actual), ids(preview), name);
  assert.equal(new Set(ids(actual)).size, ids(actual).length, name);
  if (kind === 'forecastclock') {
    assert.ok(actual.includes('android:text="' + expo.name + '"'));
    assert.equal((actual.match(/<TextClock /g) || []).length, 2);
    for (const id of ['station', 'icon', 'temp', 'setup', 'clock', 'date']) {
      assert.ok(ids(actual).includes('mr_' + id), id);
    }
  }
  assert.doesNotMatch(preview, /<ViewFlipper|android:autoStart/);
  if (kind !== 'radar') checkVariant(kind, name, daily.includes(kind) ? 7 : 0);
  else assert.doesNotMatch(actual, /<ViewFlipper|android:autoStart/);
  if (daily.includes(kind)) {
    checkVariant(kind, name + '_4', 4);
    const four = read('layout', name + '_4_preview');
    assert.deepEqual(ids(four), ids(read('layout', name + '_4')));
    assert.match(four, /@string\/mr_sample_station/);
    assert.doesNotMatch(four, /<ViewFlipper|android:autoStart|mr_day4|mr_symbol4|mr_range4/);
    assert.match(four, /#80DFFF/);
    for (const field of ['day', 'range', 'symbol']) {
      for (let i = 0; i < 7; i++) assert.ok(ids(actual).includes('mr_' + field + i), field + i);
    }
  }
}
console.log('Android widget layouts and previews OK (' + kinds.length + ')');
