// Android RemoteViews supports a limited set of platform views. Generate each
// provider's own layout and strings during prebuild, sharing the same primitives.
const fs = require('node:fs/promises');
const path = require('node:path');
const ns = 'xmlns:android="http://schemas.android.com/apk/res/android"';
const id = key => 'android:id="@+id/mr_' + key + '"';
const dims = (w, h) => 'android:layout_width="' + w + '" android:layout_height="' + h + '"';
const full = 'match_parent', flex = 'android:layout_weight="1"';
const fill = dims(full, full), row = dims(full, '0dp') + ' ' + flex, column = dims('0dp', full) + ' ' + flex;
const box = (direction, size, content, attrs = '') =>
  '<LinearLayout android:orientation="' + direction + '" ' + size + ' ' + attrs + '>' + content + '</LinearLayout>';
const horizontal = (size, content) => box('horizontal', size, content, 'android:gravity="center_vertical"');
const vertical = (size, content) => box('vertical', size, content, 'android:gravity="center_vertical"');
const label = (key, size, max, min = 10, attrs = '') =>
  `<TextView ${id(key)} ${size} android:textSize="${max}sp" android:autoSizeTextType="uniform"
  android:autoSizeMinTextSize="${min}sp" android:autoSizeMaxTextSize="${max}sp" android:autoSizeStepGranularity="1sp"
  android:textColor="#FAFAFF" android:fontFamily="sans-serif-medium" android:gravity="center_vertical"
  android:maxLines="1" android:includeFontPadding="false" android:ellipsize="end" ${attrs}/>`;
const image = (key, size, attrs = '') =>
  `<ImageView ${id(key)} ${size} android:scaleType="fitCenter" ${attrs}/>`;
const icon = width => image('icon', dims(width + 'dp', full), 'android:padding="2dp"');
const gear = image('setup', dims('28dp', full), 'android:src="@drawable/mr_settings" android:padding="5dp"');
const clock = (key, format, size) => `<TextClock ${id(key)} ${row}
  android:format12Hour="${format}" android:format24Hour="${format}" android:textSize="${size}sp"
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
const bodies = {
  Small: title(band(21)) + horizontal(band(34), temp + icon(36)) +
    label('region', band(13), 11, 8) + label('range0', band(19), 17, 10) + source(band(13)),
  Clock: horizontal(fill, vertical(dims('65dp', full), clock('clock', 'HH:mm', 20) + clock('date', 'dd.MM.', 12)) +
    label('temp', dims('0dp', full) + ' android:layout_weight="0.63"', 29, 15) +
    vertical(dims('0dp', full) + ' android:layout_weight="1.35"', label('station', row, 14) +
      label('condition', row, 12, 9) + label('stamp', row, 10, 8)) + gear),
  Details: title(band(20)) + details(band(30)) + forecast + source(band(12)),
  Overview: title() + details(dims(full, '48dp')) +
    horizontal(row, sideForecast + vertical(column, radar + label('radar_stamp', dims(full, '16dp'), 11, 8))) +
    label('alerts', dims(full, '24dp'), 13, 9) + source(),
  Radar: title() + radar + horizontal(dims(full, '34dp'), label('radar_stamp', column, 13, 9) +
    image('refresh', dims('42dp', full), 'android:src="@drawable/mr_refresh" android:padding="5dp"')),
};
function layout(type) {
  return `<FrameLayout ${ns} ${id('root')} ${fill}>
    <ImageView ${id('bg')} ${fill} android:scaleType="fitXY" />
    <LinearLayout ${fill} android:orientation="vertical" android:paddingLeft="11dp" android:paddingRight="8dp"
      android:paddingTop="${type === 'Clock' ? 2 : 6}dp" android:paddingBottom="${type === 'Clock' ? 2 : 7}dp">
      ${bodies[type]}
    </LinearLayout>
  </FrameLayout>`;
}
async function generate(res, widgets, setup) {
  async function save(file, value) {
    await fs.mkdir(path.dirname(path.join(res, file)), { recursive: true });
    await fs.writeFile(path.join(res, file), value + '\n');
  }
  for (const [type, , , w, h] of widgets) {
    const name = 'mr_' + type.toLowerCase();
    await save('layout/' + name + '.xml', layout(type));
    await save('xml/' + name + '.xml', `<appwidget-provider ${ns}
      android:targetCellWidth="${w}" android:targetCellHeight="${h}"
      android:minWidth="${w * 70 - 30}dp" android:minHeight="${h * 70 - 30}dp"
      android:minResizeWidth="${w === 4 ? 205 : 110}dp" android:minResizeHeight="${h * 70 - 30}dp"
      android:resizeMode="horizontal|vertical" android:widgetCategory="home_screen"
      android:updatePeriodMillis="0" android:widgetFeatures="reconfigurable"
      android:configure="${setup}" android:initialLayout="@layout/mr_initial"
      android:previewLayout="@layout/mr_initial" android:description="@string/${name}"/>`);
  }
  for (const [dir, index] of [['values', 1], ['values-en', 2]]) {
    await save(dir + '/mr_widgets.xml', '<resources>' + widgets.map(spec =>
      `<string name="mr_${spec[0].toLowerCase()}">MeteoRadar · ${spec[index]} ${spec[3]}×${spec[4]}</string>`
    ).join('\n') + '</resources>');
  }
}
module.exports = { generate };
