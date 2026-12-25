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
  android:textColor="#F7FBFF" android:fontFamily="${font}" android:gravity="${gravity}"
  android:maxLines="1" android:includeFontPadding="false" android:ellipsize="end" />`;
const image = (key, size, attrs = '') =>
  `<ImageView ${id(key)} ${size} android:scaleType="fitCenter" ${attrs}/>`;
// The host animates four vector resources locally and suspends the flipper
// when hidden. The alternate static layout has no ticking views at all.
function weatherIcon(key, size, padding, moving) {
  const inset = 'android:padding="' + padding + 'dp"';
  if (!moving) return image(key, size, inset);
  const frames = Array.from({ length: 4 }, (_, n) =>
    image(key + (n ? '_f' + n : ''), fill, inset + ' android:importantForAccessibility="no"')
  ).join('');
  return `<ViewFlipper ${id(key + '_motion')} ${size} android:autoStart="true"
    android:flipInterval="${key === 'icon' ? 1000 : 1350}" android:animateFirstView="false"
    android:inAnimation="@android:anim/fade_in" android:outAnimation="@android:anim/fade_out"
    android:importantForAccessibility="yes">${frames}</ViewFlipper>`;
}
const gear = image('setup', dims('28dp', full), 'android:src="@drawable/mr_settings" android:padding="5dp"');
const clock = (key, format, size) => `<TextClock ${id(key)} ${row}
  android:format12Hour="${format}" android:format24Hour="${format}" android:textColor="#FFFFFF" android:textSize="${size}sp"
  android:gravity="center" android:includeFontPadding="false" android:fontFamily="sans-serif-medium" />`;
const band = weight => dims(full, '0dp') + ' android:layout_weight="' + weight + '"';
const title = (size = dims(full, '25dp')) => horizontal(size, label('station', column, 16, 11) + gear);
const temp = label('temp', column, 40, 15);
const radar = image('map', row, 'android:padding="2dp"');
const divider = size => `<ImageView ${size} android:background="#4D64A8C8" android:importantForAccessibility="no"/>`;
const thin = (key, size, max, min, gravity = 'center') =>
  label(key, size, max, min, gravity, 'sans-serif-light');
const live = (key, format, size, min, max, gravity) =>
  `<TextClock ${id(key)} ${size} android:format12Hour="${format}" android:format24Hour="${format}"
    android:gravity="${gravity}" android:includeFontPadding="false" android:fontFamily="sans-serif-light"
    android:maxLines="1" android:textColor="#FFFFFF" android:textSize="${min}sp" android:autoSizeTextType="uniform"
    android:autoSizeMinTextSize="${min}sp" android:autoSizeMaxTextSize="${max}sp" android:autoSizeStepGranularity="1sp"/>`;
const dailyWidgets = new Set(['ForecastClock', 'Details', 'Overview']);
function layouts(dayCount, moving) {
  const four = dayCount === 4;
  const icon = width => weatherIcon('icon', dims(width + 'dp', full), 2, moving);
  const symbol = (i, size) => weatherIcon('symbol' + i, size, 1, moving);
  const forecast = (clock = false) => horizontal(band(clock ? 40 : 51),
    Array.from({ length: dayCount }, (_, i) => {
      const day = label('day' + i, band(24), four ? 15 : clock ? 14 : 12, 8, 'center');
      const range = label('range' + i, band(four ? 26 : 28) +
        ' android:paddingLeft="2dp" android:paddingRight="2dp"', four ? 18 : 13, 8, 'center', 'sans-serif');
      const art = symbol(i, band(four ? 50 : 48));
      // Keep the four-day clock's original day / temperature / icon order.
      return vertical(column, day + (four && clock ? range + art : art + range));
    }).join(divider(dims('1dp', full))));
  const sideForecast = vertical(column, Array.from({ length: dayCount }, (_, i) =>
    horizontal(row, label('day' + i, column, four ? 14 : 12, 8) +
      symbol(i, dims(four ? '32dp' : '22dp', full)) +
      label('range' + i, dims('0dp', full) + ' android:layout_weight="' + (four ? '1.12' : '1.55') + '"',
        four ? 15 : 14, 8, 'center'))).join(''));
  const details = size => horizontal(size,
    icon(44) + label('temp', dims('0dp', full) + ' android:layout_weight="0.8"', 35, 17) +
    vertical(dims('0dp', full) + ' android:layout_weight="1.45"',
      label('condition', row, 15) + label('wind', row, 13, 9)));
  return {
    Small: title(band(26)) + horizontal(band(47), temp + icon(43)) +
      label('range0', band(27), 19, 10, 'center'),
    Clock: horizontal(fill, vertical(dims('65dp', full), clock('clock', 'HH:mm', 20) + clock('date', 'dd.MM.', 12)) +
      icon(34) + label('temp', dims('0dp', full) + ' android:layout_weight="0.63"', 29, 15) +
      vertical(dims('0dp', full) + ' android:layout_weight="1.35"', label('station', row, 14, 8) +
        label('condition', row, 12, 9)) + gear),
    ForecastClock:
      horizontal(band(12), live('date', 'EEEE, d. M.', column, 10, 16, 'start|center_vertical') +
        label('brand', dims('92dp', full), 12, 9, 'end|center_vertical') + gear) +
      live('clock', 'HH:mm', band(30), 34, 96, 'center') +
      horizontal(band(18), thin('station', dims('0dp', full) + ' android:layout_weight="2.25"', 23, 10, 'start|center_vertical') +
        thin('temp', column, 36, 16, 'end|center_vertical') + icon(40)) +
      divider(dims(full, '1dp')) + forecast(true),
    Details: title(band(20)) + details(band(29)) + divider(dims(full, '1dp')) + forecast(),
    Overview: title() + details(dims(full, '46dp')) + divider(dims(full, '1dp')) +
      horizontal(row, sideForecast + vertical(column, label('radar_stamp', dims(full, '16dp'), 11, 8, 'center') + radar)) +
      label('alerts', dims(full, '22dp'), 13, 9),
    Radar: horizontal(dims(full, '33dp'), label('station', column, 15, 9) +
      label('radar_stamp', dims('78dp', full), 13, 8, 'center') +
      image('refresh', dims('34dp', full), 'android:src="@drawable/mr_refresh" android:padding="6dp"') + gear) + radar,
  };
}
// A launcher may inflate initialLayout instead of previewLayout. It should show
// the correct structure immediately, but it must never display example weather.
const copy = {
  station: ['Postaja', 'Station'], loading: ['Učitavanje…', 'Loading…'],
  today: ['Danas', 'Today'], tomorrow: ['Sutra', 'Tmrw'],
  example: ['Primjer', 'Example'], sample_station: ['Primjer · Pula', 'Example · Pula'],
  sample_radar: ['Primjer · Radar HR', 'Example · Radar HR'], sky: ['Umjereno oblačno', 'Partly cloudy'],
  humidity: ['Vlaga 62 % · 8 km/h', 'Humidity 62% · 8 km/h'], alerts: ['Upozorenja za HR', 'Croatia alerts'],
  saturday: ['Sub', 'Sat'], sunday: ['Ned', 'Sun'], monday: ['Pon', 'Mon'],
  tuesday: ['Uto', 'Tue'], wednesday: ['Sri', 'Wed'],
};
const str = key => '@string/mr_' + key;
const initial = {
  station: str('loading'), brand: 'Rašo Weather', temp: '–°', condition: '–', wind: '–',
  radar_stamp: str('loading'), alerts: str('alerts'),
  day0: str('today'), day1: str('tomorrow'), day2: '+2', day3: '+3',
  day4: '+4', day5: '+5', day6: '+6',
  ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => ['range' + i, '–'])),
};
const sample = {
  ...initial, station: str('sample_station'), radar_stamp: str('example'),
  condition: str('sky'), wind: str('humidity'), temp: '12°', day2: str('saturday'), day3: str('sunday'),
  day4: str('monday'), day5: str('tuesday'), day6: str('wednesday'),
  range0: '8°/14°', range1: '6°/12°', range2: '8°/13°', range3: '9°/16°',
  range4: '8°/15°', range5: '6°/14°', range6: '6°/12°',
};
const art = { icon: 'partly', symbol0: 'partly', symbol1: 'rain', symbol2: 'cloud', symbol3: 'sun', symbol4: 'mostly_clear', symbol5: 'showers', symbol6: 'cloud', map: 'preview_scope' };
function layout(type, preview = false, dayCount = 7, moving = false) {
  const bodies = layouts(dayCount, moving);
  const text = preview ? { ...sample } : { ...initial };
  if (type === 'Radar') text.station = preview ? str('sample_radar') : 'Radar HR';
  const content = bodies[type].replace(/android:id="@\+id\/mr_(\w+)"/g, (attr, key) => {
    if (text[key]) return attr + ` android:text="${text[key]}"`;
    if (/_f[1-3]$/.test(key)) return attr + ' android:src="@drawable/mr_none"';
    if (art[key]) {
      const drawable = preview ? art[key] : key === 'map' ? 'no_radar' : 'none';
      return attr + ` android:src="@drawable/mr_${drawable}"`;
    }
    return attr;
  });
  // Launcher previews have no RemoteViews commands, so apply their default palette in XML.
  const styled = content.replace(/<(TextView|TextClock) [^>]+>/g, view => {
    const key = view.match(/id\/mr_(\w+)"/)?.[1];
    let color = '#F7FBFF';
    if (key === 'temp' || (type === 'Clock' && key === 'clock')) color = '#FFD058';
    if (['brand', 'day0', 'range0'].includes(key) || (type === 'ForecastClock' && key === 'date')) color = '#80DFFF';
    if (['wind', 'radar_stamp'].includes(key) || (type === 'Clock' && key === 'date')) color = '#C6DFF1';
    if (key === 'alerts') color = '#FFD3A1';
    return view.replace(/android:textColor="[^"]+"/, 'android:textColor="' + color + '"');
  });
  return `<FrameLayout ${ns} ${id('root')} ${fill}>
    <ImageView ${id('bg')} ${fill} android:scaleType="fitXY" android:src="@drawable/mr_dark"/>
    <LinearLayout ${fill} android:orientation="vertical" android:paddingLeft="11dp" android:paddingRight="8dp"
      android:paddingTop="${type === 'Clock' ? 2 : 6}dp" android:paddingBottom="${type === 'Clock' ? 2 : 7}dp">
      ${styled}
    </LinearLayout>
  </FrameLayout>`;
}
async function generate(res, widgets, setup) {
  async function save(file, value) {
    await fs.mkdir(path.dirname(path.join(res, file)), { recursive: true });
    await fs.writeFile(path.join(res, file), value + '\n');
  }
  await require('./iconFrames').generateIconFrames(res);
  for (const action of ['settings', 'refresh']) {
    const file = 'drawable/mr_' + action;
    const icon = await fs.readFile(path.join(__dirname, 'res', file + '.xml'), 'utf8');
    await save(file + '_ink.xml', icon.replace(/android:strokeColor="#[0-9A-Fa-f]+"/g, 'android:strokeColor="#185180"'));
  }
  await save('drawable/mr_preview_scope.xml', previewRadar());
  for (const [type, , , w, h] of widgets) {
    const name = 'mr_' + type.toLowerCase();
    for (const days of dailyWidgets.has(type) ? [7, 4] : [7]) {
      const base = 'layout/' + name + (days === 4 ? '_4' : '');
      await save(base + '.xml', layout(type, false, days));
      if (type !== 'Radar') await save(base + '_motion.xml', layout(type, false, days, true));
    }
    await save('layout/' + name + '_preview.xml', layout(type, true));
    if (dailyWidgets.has(type)) await save('layout/' + name + '_4_preview.xml', layout(type, true, 4));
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
