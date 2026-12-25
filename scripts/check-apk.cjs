// Optional post-build checks for a standalone release APK. Does not install or upload it.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const app = require('../app.json').expo;
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
const folder = process.env.ANDROID_BUILD_TOOLS || (sdk && path.join(sdk, 'build-tools', '36.0.0'));
const apk = path.resolve(
  process.argv[2] || 'android/app/build/outputs/apk/release/app-release.apk',
);
const id = app.android.package;

function tool(command, ...args) {
  const filename = folder ? path.join(folder, command) : command;
  return execFileSync(filename, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
}
assert.ok(fs.statSync(apk).isFile(), 'APK missing');
tool('apksigner', 'verify', apk);
tool('zipalign', '-c', '-P', '16', '4', apk);
const info = tool('aapt', 'dump', 'badging', apk);
const manifest = tool('aapt', 'dump', 'xmltree', apk, 'AndroidManifest.xml');
const files = new Set(tool('aapt', 'list', apk).split(/\r?\n/));
const names = ['Small', 'Clock', 'ForecastClock', 'Details', 'Overview', 'Radar'];
assert.ok(
  info.includes(
    "package: name='" +
      id +
      "' versionCode='" +
      app.android.versionCode +
      "' versionName='" +
      app.version +
      "'",
  ),
);
assert.ok(info.includes("application-label:'" + app.name + "'"));
assert.ok(info.includes("launchable-activity: name='" + id + ".MainActivity'"));
assert.ok(!info.includes('application-debuggable'));
assert.ok(
  manifest
    .split('\n')
    .some((line) => line.includes('android:scheme') && line.includes('"' + app.scheme + '"')),
);
for (const perm of app.android.blockedPermissions)
  assert.ok(!info.includes("name='" + perm + "'"), perm);
for (const type of names) assert.ok(manifest.includes(id + '.widgets.' + type + 'Provider'), type);
assert.equal(
  manifest.split('\n').filter((line) => line.includes('android.appwidget.action.APPWIDGET_UPDATE'))
    .length,
  names.length,
);
assert.ok(manifest.includes(id + '.widgets.WidgetSetup'));
assert.ok(files.has('assets/index.android.bundle'));
// Hermes stores the embedded WebView document as a single string. A stale
// Metro bundle can otherwise pass all the Android manifest checks above.
const bundle = execFileSync('unzip', ['-p', apk, 'assets/index.android.bundle'], {
  maxBuffer: 32 * 1024 * 1024,
});
const map = require('./map.cjs').render();
assert.ok(
  bundle.includes(Buffer.from(map)) || bundle.includes(Buffer.from(map, 'utf16le')),
  'Ugrađena karta ne odgovara izvorima. Provjeri verziju projekta i ponovi izgradnju.',
);
const abis = new Set(
  [...files].filter((f) => /^lib\/[^/]+\/[^/]+\.so$/.test(f)).map((f) => f.split('/')[1]),
);
assert.ok(abis.has('arm64-v8a'));
for (const abi of abis) {
  for (const so of ['libreactnative.so', 'libhermes.so', 'libexpo-modules-core.so']) {
    const entry = 'lib/' + abi + '/' + so;
    assert.ok(files.has(entry), entry);
  }
}
console.log(
  app.name,
  app.version,
  '·',
  id,
  '·',
  Array.from(abis).join(', '),
  '·',
  names.length,
  'widgeta',
);
console.log('Provjereni su potpis, poravnanje, dozvole, poveznice, manifest i ugrađena karta.');
