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

const kinds = ['small', 'clock', 'forecastclock', 'details', 'overview', 'radar'];
for (const kind of kinds) {
  const name = 'mr_' + kind;
  const provider = read('xml', name);
  assert.ok(provider.includes(`android:initialLayout="@layout/${name}"`), name);
  assert.ok(provider.includes(`android:previewLayout="@layout/${name}_preview"`), name);
  assert.ok(provider.includes(`android:previewImage="@drawable/${name}_preview"`), name);

  const actual = read('layout', name);
  const preview = read('layout', name + '_preview');
  assert.doesNotMatch(actual, /@string\/mr_(sample|example)|mr_preview_scope/);
  assert.match(actual, /@string\/mr_loading/);
  assert.match(preview, /@string\/mr_example/);
  assert.match(read('drawable', name + '_preview'), /<vector/);
  const ids = xml => [...xml.matchAll(/@\+id\/(mr_\w+)/g)].map(m => m[1]);
  assert.deepEqual(ids(actual), ids(preview), name);
  assert.equal(new Set(ids(actual)).size, ids(actual).length, name);
  if (kind === 'forecastclock') {
    assert.equal((actual.match(/<TextClock /g) || []).length, 2);
    for (const id of ['station', 'stamp', 'icon', 'temp', 'region', 'setup', 'clock', 'date']) {
      assert.ok(ids(actual).includes('mr_' + id), id);
    }
    for (const field of ['day', 'range', 'symbol']) {
      for (let i = 0; i < 4; i++) assert.ok(ids(actual).includes('mr_' + field + i), field + i);
    }
  }
}
console.log('Android widget layouts and previews OK (' + kinds.length + ')');
