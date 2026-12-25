const { withAndroidManifest, withAppBuildGradle, withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs/promises');
const path = require('node:path');
const { generate } = require('./widgets/layouts');

const widgets = [
  ['Small', 'Vrijeme', 'Weather', 2, 2],
  ['Clock', 'Sat i vrijeme', 'Clock and weather', 4, 1],
  ['ForecastClock', 'Sat i prognoza', 'Clock and forecast', 4, 3],
  ['Details', 'Prognoza', 'Forecast', 4, 2],
  ['Overview', 'Pregled', 'Overview', 4, 4],
  ['Radar', 'Radar', 'Radar', 4, 3],
];
const configName = '.widgets.WidgetSetup';
const action = name => [{ action: [{ $: { 'android:name': 'android.appwidget.action.' + name } }] }];
const upsert = (items, node) => [
  ...(items || []).filter(it => it.$['android:name'] !== node.$['android:name']),
  node,
];

module.exports = config => {
  const pkg = config.android.package;
  if (pkg !== 'hr.rasodigital.rasoweather') throw new Error('Adjust native widget packages before renaming applicationId');
  withAndroidManifest(config, c => {
    const app = c.modResults.manifest.application[0];
    app.activity = upsert(app.activity, {
      $: {
        'android:name': configName,
        'android:theme': '@android:style/Theme.Material.NoActionBar',
        'android:exported': 'true',
        'android:excludeFromRecents': 'true',
      },
      'intent-filter': action('APPWIDGET_CONFIGURE'),
    });
    for (const [type] of widgets) {
      const key = 'mr_' + type.toLowerCase();
      app.receiver = upsert(app.receiver, {
        $: {
          'android:name': '.widgets.' + type + 'Provider',
          'android:label': '@string/' + key,
          'android:exported': 'false',
        },
        'intent-filter': action('APPWIDGET_UPDATE'),
        'meta-data': [{ $: {
          'android:name': 'android.appwidget.provider',
          'android:resource': '@xml/' + key,
        } }],
      });
    }
    return c;
  });
  withAppBuildGradle(config, c => {
    if (!c.modResults.contents.includes('androidx.work:work-runtime:')) {
      c.modResults.contents += '\ndependencies { implementation("androidx.work:work-runtime:2.10.1") }\n';
    }
    return c;
  });
  return withDangerousMod(config, ['android', async c => {
    const main = path.join(c.modRequest.platformProjectRoot, 'app/src/main');
    const folder = path.join(__dirname, 'widgets');
    const res = path.join(main, 'res');
    await fs.cp(path.join(folder, 'src'), path.join(main, 'java', ...pkg.split('.'), 'widgets'), { recursive: true });
    await fs.cp(path.join(folder, 'res'), res, { recursive: true });
    await fs.mkdir(path.join(res, 'raw'), { recursive: true });
    await fs.copyFile(path.join(__dirname, '../src/data/regions.json'), path.join(res, 'raw/mr_regions.json'));
    await generate(res, widgets, pkg + configName);
    return c;
  }]);
};
