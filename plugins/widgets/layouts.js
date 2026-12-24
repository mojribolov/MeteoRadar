// Android RemoteViews supports a limited set of platform views. Generate each
// provider's own layout and strings during prebuild, sharing the same primitives.
const fs = require('node:fs/promises');
const path = require('node:path');
const { previewImage, previewRadar } = require('./previews');
const ns = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const id = key => 'android:id="@+id/mr_' + key + '"';
const dims = (w, h) => 'android:layout_width="' + w + '" android:layout_height="' + h + '"';
const full = 'match_parent', flex = 'android:layout_weight="1"';
const fill = dims(full, full), row = dims(full, '0dp') + ' ' + flex, column = dims('0dp', full) + ' ' + flex;
const box = (direction, size, content, attrs = '') =>
  '<LinearLayout android:orientation="' + direction + '" ' + size + ' ' + attrs + '>' + content + '</LinearLayout>';
const horizontal = (size, content) => box('horizontal', size, content, 'android:gravity="center_vertical"');
const vertical = (size, content) => box('vertical', size, content, 'android:gravity="center_vertical"');
const label = (key, size, max, min = 10, gravity = 'center_vertical', font = 'sans-serif-medium') =>
  `<TextView ${id(key)} ${size} android:textSize="${max}sp" android:autoSizeTextType="uniform"
  android:autoSizeMinTextSize="${min}sp" android:autoSizeMaxTextSize="${max}sp" android:autoSizeStepGranularity="1sp"
  android:textColor="#FAFAFF" android:fontFamily="${font}" android:gravity="${gravity}"
  android:maxLines="1" android:includeFontPadding="false" android:ellipsize="end" />`;
const image = (key, size, attrs = '') =>
  `<ImageView ${id(key)} ${size} android:scaleType="fitCenter" ${attrs}/>`;
const icon = width => image('icon', dims(width + 'dp', full), 'android:padding="2dp"');
const gear = image('setup', dims('28dp', full), 'android:src="@drawable/mr_settings" android:padding="5dp"');
const clock = (key, format, size) => `<TextClock ${id(key)} ${row}
  android:format12Hour="${format}" android:format24Hour="${format}" android:textColor="#FFFFFF" android:textSize="${size}sp"
  android:gravity="center" android:includeFontPadding="false" android:fontFamily="sans-serif-medium" />`;
const band = weight => dims(full, '0dp') + ' android:layout_weight="' + weight + '"';
const title = (size = dims(full, '25dp')) => horizontal(size, label('station', column, 16, 11) + gear);
const temp = label('temp', column, 40, 15);
const source = (size = dims(full, '15dp')) => label('stamp', size, 11, 8);
const radar = image('map', row, 'android:padding="2dp"');
const forecast = label('region', band(12), 11, 8) +
  horizontal(band(26), Array.from({ length: 4 }, (_, i) =>
    vertical(column, label('day' + i, row, 11, 9) + label('range' + i, row, 14, 9))).join(''));
const sideForecast = vertical(column, label('region', dims(full, '17dp'), 11, 8) +
  Array.from({ length: 4 }, (_, i) =>
    horizontal(row, label('day' + i, column, 12, 8) + label('range' + i, column, 15, 9))).join(''));
const details = size => horizontal(size,
  icon(44) + label('temp', dims('0dp', full) + ' android:layout_weight="0.8"', 35, 17) +
  vertical(dims('0dp', full) + ' android:layout_weight="1.45"',
    label('condition', row, 15) + label('wind', row, 13, 9)));
const thin = (key, size, max, min, gravity = 'center') =>
  label(key, size, max, min, gravity, 'sans-serif-light');
const live = (key, format, size, min, max, gravity) =>
  `<TextClock ${id(key)} ${size} android:format12Hour="${format}" android:format24Hour="${format}"
    android:gravity="${gravity}" android:includeFontPadding="false" android:fontFamily="sans-serif-light"
    android:maxLines="1" android:textColor="#FFFFFF" android:textSize="${min}sp" android:autoSizeTextType="uniform"
    android:autoSizeMinTextSize="${min}sp" android:autoSizeMaxTextSize="${max}sp" android:autoSizeStepGranularity="1sp"/>`;
const divider = size => `<ImageView ${size} android:background="#7798B7CA" android:importantForAccessibility="no"/>`;
const clockDays = Array.from({ length: 4 }, (_, i) =>
  vertical(column, thin('day' + i, band(24), 15, 8) + thin('range' + i, band(28), 18, 8) +
    image('symbol' + i, band(48), 'android:padding="1dp"'))).join(divider(dims('1dp', full)));
const bodies = {
  Small: title(band(21)) + horizontal(band(34), temp + icon(36)) +
    label('region', band(13), 11, 8) + label('range0', band(19), 17, 10) + source(band(13)),
  Clock: horizontal(fill, vertical(dims('65dp', full), clock('clock', 'HH:mm', 20) + clock('date', 'dd.MM.', 12)) +
    label('temp', dims('0dp', full) + ' android:layout_weight="0.63"', 29, 15) +
    vertical(dims('0dp', full) + ' android:layout_weight="1.35"', label('station', row, 14) +
      label('condition', row, 12, 9) + label('stamp', row, 10, 8)) + gear),
  ForecastClock:
    horizontal(band(12), live('date', 'EEEE, d. M.', column, 10, 16, 'start|center_vertical') +
      label('brand', dims('72dp', full), 12, 9, 'end|center_vertical') + gear) +
    live('clock', 'HH:mm', band(30), 34, 96, 'center') +
    horizontal(band(17), thin('station', dims('0dp', full) + ' android:layout_weight="2.25"', 23, 10, 'start|center_vertical') +
      thin('temp', column, 36, 16, 'end|center_vertical') + icon(40)) +
    divider(dims(full, '1dp')) + horizontal(band(33), clockDays) +
    horizontal(band(8), label('stamp', column, 10, 8) +
      label('region', dims('0dp', full) + ' android:layout_weight="1.7"', 10, 8, 'end|center_vertical')),
  Details: title(band(20)) + details(band(30)) + forecast + source(band(12)),
  Overview: title() + details(dims(full, '48dp')) +
    horizontal(row, sideForecast + vertical(column, radar + label('radar_stamp', dims(full, '16dp'), 11, 8))) +
    label('alerts', dims(full, '24dp'), 13, 9) + source(),
  Radar: title() + radar + horizontal(dims(full, '34dp'), label('radar_stamp', column, 13, 9) +
    image('refresh', dims('42dp', full), 'android:src="@drawable/mr_refresh" android:padding="5dp"')),
};
// A launcher may inflate initialLayout instead of previewLayout. It should show
// the correct structure immediately, but it must never display example weather.
const copy = {
  station: ['Postaja', 'Station'], loading: ['Učitavanje…', 'Loading…'],
  forecast: ['Prognoza', 'Forecast'], today: ['danas', 'today'], tomorrow: ['sutra', 'tomorrow'],
  example: ['Primjer', 'Example'], sample_station: ['Primjer · Pula', 'Example · Pula'],
  sample_radar: ['Primjer · Radar HR', 'Example · Radar HR'], sky: ['Umjereno oblačno', 'Partly cloudy'],
  humidity: ['Vlaga 62 % · 8 km/h', 'Humidity 62% · 8 km/h'], alerts: ['Upozorenja za HR', 'Croatia alerts'],
  saturday: ['subota', 'Saturday'], sunday: ['nedjelja', 'Sunday'],
};
const str = key => '@string/mr_' + key;
const initial = {
  station: str('station'), brand: 'MeteoRadar', temp: '–°', condition: '–', wind: '–',
  stamp: str('loading'), radar_stamp: str('loading'), region: str('forecast'), alerts: str('alerts'),
  day0: str('today'), day1: str('tomorrow'), day2: '+2', day3: '+3',
  range0: '–° / –°', range1: '–° / –°', range2: '–° / –°', range3: '–° / –°',
};
const sample = {
  ...initial, station: str('sample_station'), stamp: str('example'), radar_stamp: str('example'),
  condition: str('sky'), wind: str('humidity'), temp: '12°', day2: str('saturday'), day3: str('sunday'),
  range0: '8° / 14°', range1: '6° / 12°', range2: '8° / 13°', range3: '9° / 16°',
};
const art = { icon: 'partly', symbol0: 'partly', symbol1: 'rain', symbol2: 'cloud', symbol3: 'sun', map: 'preview_scope' };
function layout(type, preview = false) {
  const text = preview ? { ...sample } : { ...initial };
  if (type === 'Radar') text.station = preview ? str('sample_radar') : 'Radar HR';
  const content = bodies[type].replace(/android:id="@\+id\/mr_(\w+)"/g, (attr, key) => {
    if (text[key]) return attr + ` android:text="${text[key]}"`;
    if (art[key]) {
      const drawable = preview ? art[key] : key === 'map' ? 'no_radar' : 'none';
      return attr + ` android:src="@drawable/mr_${drawable}"`;
    }
    return attr;
  });
  return `<FrameLayout ${ns} ${id('root')} ${fill}>
    <ImageView ${id('bg')} ${fill} android:scaleType="fitXY" android:src="@drawable/mr_dark"/>
    <LinearLayout ${fill} android:orientation="vertical" android:paddingLeft="11dp" android:paddingRight="8dp"
      android:paddingTop="${type === 'Clock' ? 2 : 6}dp" android:paddingBottom="${type === 'Clock' ? 2 : 7}dp">
      ${content}
    </LinearLayout>
  </FrameLayout>`;
}
async function generate(res, widgets, setup) {
  async function save(file, value) {
    await fs.mkdir(path.dirname(path.join(res, file)), { recursive: true });
    await fs.writeFile(path.join(res, file), value + '\n');
  }
  await save('drawable/mr_preview_scope.xml', previewRadar());
  for (const [type, , , w, h] of widgets) {
    const name = 'mr_' + type.toLowerCase();
    await save('layout/' + name + '.xml', layout(type));
    await save('layout/' + name + '_preview.xml', layout(type, true));
    await save('drawable/' + name + '_preview.xml', previewImage(type));
    await save('xml/' + name + '.xml', `<appwidget-provider ${ns}
      android:targetCellWidth="${w}" android:targetCellHeight="${h}"
      android:minWidth="${w * 70 - 30}dp" android:minHeight="${h * 70 - 30}dp"
      android:minResizeWidth="${w === 4 ? 205 : 110}dp" android:minResizeHeight="${h * 70 - 30}dp"
      android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"
      android:updatePeriodMillis="0" android:widgetFeatures="reconfigurable"
      android:configure="${setup}" android:initialLayout="@layout/${name}"
      android:previewLayout="@layout/${name}_preview" android:previewImage="@drawable/${name}_preview"
      android:description="@string/${name}"/>`);
  }
  for (const [dir, index] of [['values', 1], ['values-en', 2]]) {
    await save(dir + '/mr_widgets.xml', '<resources>' + widgets.map(spec =>
      `<string name="mr_${spec[0].toLowerCase()}">${spec[index]} ${spec[3]}×${spec[4]}</string>`
    ).join('\n') + Object.entries(copy).map(([key, values]) =>
      `<string name="mr_${key}">${values[index - 1]}</string>`
    ).join('\n') + '</resources>');
  }
}
module.exports = { generate };
