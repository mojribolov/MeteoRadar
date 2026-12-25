// Some launchers only load android:previewImage. These scale-independent
// illustrations use the same local weather glyphs as the RemoteViews.
// The radar scope is a pictogram, never a downloaded weather measurement.
const fs = require('node:fs');
const path = require('node:path');
const vector = (w, h, content) => `<vector xmlns:android="http://schemas.android.com/apk/res/android"
  android:width="${w}dp" android:height="${h}dp" android:viewportWidth="${w}" android:viewportHeight="${h}">
  ${content}
</vector>`;
const group = (x, y, scale, content) => `<group android:translateX="${x}" android:translateY="${y}"
    android:scaleX="${scale}" android:scaleY="${scale}">${content}</group>`;
const fill = (d, color) => `<path android:fillColor="${color}" android:pathData="${d}"/>`;
const line = (d, color, size = 1.1) => `<path android:strokeColor="${color}" android:strokeWidth="${size}"
    android:strokeLineCap="round" android:strokeLineJoin="round" android:pathData="${d}"/>`;
const circle = (x, y, r) => `M${x - r},${y}a${r},${r} 0 1,1 ${r * 2},0a${r},${r} 0 1,1 -${r * 2},0`;
const muted = '#80DFFF', gold = '#FFD058', white = '#F7FBFF';
function icon(name, x, y, width) {
  const xml = fs.readFileSync(path.join(__dirname, 'res/drawable/mr_' + name + '.xml'), 'utf8');
  return group(x, y, width / 24, xml.slice(xml.indexOf('>') + 1, xml.lastIndexOf('</vector>')));
}
// Compact monoline lettering for legacy vector previews. No embedded font.
const glyphs = {
  O: 'M0,4C0,-1.4 5,-1.4 5,4C5,9.4 0,9.4 0,4',
  P: 'M0,8V0H3A2.1,2.1 0 1,1 3,4.2H0', R: 'M0,8V0H3A2.1,2.1 0 1,1 3,4.2H0M2.4,4.2L5.5,8',
  I: 'M2.5,0V8', M: 'M0,8V0L2.5,5L5,0V8', J: 'M5,0V5.5A2.5,2.5 0 0,1 0,5.5', E: 'M5,0H0V8H5M0,4H4',
  U: 'M0,0V5.5A2.5,2.5 0 0,0 5,5.5V0', L: 'M0,0V8H5', A: 'M0,8L2.5,0L5,8M1,5H4',
  D: 'M0,0V8H1A4,4 0 0,0 1,0Z', S: 'M5,1Q1,-1.3 0.3,1.8C0,4.5 5.2,3.3 5,6Q4.5,9 0,7',
  N: 'M0,8V0L5,8V0', T: 'M0,0H5M2.5,0V8', B: 'M0,0H3A2,2 0 0,1 3,4H0H3A2,2 0 0,1 3,8H0Z',
  0: 'M0,4C0,-1.4 5,-1.4 5,4C5,9.4 0,9.4 0,4', 1: 'M0.7,1.8L3.2,0V8',
  2: 'M0,2C0,-0.8 5,-0.8 5,2Q5,3.5 0,8H5', 3: 'M0,0H5L2,3.5C7,3 5,10 0,7',
  4: 'M4,8V0L0,5.5H5.5', 6: 'M4.6,0.5Q0,-1.3 0,5.5' + circle(2.5, 5.5, 2.5),
  8: circle(2.5, 1.9, 1.9) + circle(2.5, 5.9, 2.1), 9: circle(2.5, 2.5, 2.5) + 'M5,2.5Q5,9.2 0.7,7.6',
  '/': 'M0,8L4,0', '°': circle(1.7, 1.5, 1.5), ':': 'M1,2V2.1M1,6V6.1', '.': 'M1,8V7.9',
};
function text(value, x, y, h, color = white, stroke = 1) {
  let left = 0;
  return group(x, y, h / 8, [...value].map(c => {
    const glyph = c === ' ' ? '' : group(left, 0, 1, line(glyphs[c], color, stroke));
    left += '°:. '.includes(c) ? 5 : 8;
    return glyph;
  }).join(''));
}
const scope = [46, 31, 16].map(r => line(circle(50, 50, r), '#548CB8')).join('') +
  line('M50,2V98M2,50H98', '#548CB8') +
  fill('M50,50L50,4A46,46 0 0,1 89.84,27Z', '#9980DFFF') +
  line('M50,50L90,27', '#80DFFF', 2) + fill(circle(50, 50, 3), white) +
  fill(circle(66, 26, 3) + circle(33, 54, 4), '#80DFFF') + fill(circle(72, 64, 3), gold);
const previewRadar = () => vector(100, 100, scope);
const days = ['DANAS', 'SUTRA', 'SUB', 'NED', 'PON', 'UTO', 'SRI'];
const ranges = ['8°/14°', '6°/12°', '8°/13°', '9°/16°', '8°/14°', '6°/14°', '6°/12°'];
const symbols = ['partly', 'rain', 'cloud', 'sun', 'mostly_clear', 'showers', 'cloud'];
const heights = { Small: 148, Clock: 66, Details: 148, Overview: 286, ForecastClock: 222, Radar: 222 };
function week(y, height) {
  let art = '';
  for (let i = 0; i < days.length; i++) {
    const x = 33 + i * 41;
    const size = height > 70 ? 31 : 23;
    if (i) art += line(`M${x - 20},${y}v${height}`, '#185180');
    art += text(days[i], x - days[i].length * 3, y + 3, 6, muted) +
      icon(symbols[i], x - size / 2, y + (height - size) / 2, size) +
      text(ranges[i], x - 15, y + height - 11, 6.5);
  }
  return art;
}
function previewImage(type) {
  const w = type === 'Small' ? 148 : 312, h = heights[type];
  let art = fill(`M20,0H${w - 20}Q${w},0 ${w},20V${h - 20}Q${w},${h} ${w - 20},${h}H20Q0,${h} 0,${h - 20}V20Q0,0 20,0Z`, '#0A1C32');
  art += line(`M23,1H${w - 23}Q${w - 1},1 ${w - 1},23V${h - 23}Q${w - 1},${h - 1} ${w - 23},${h - 1}H23Q1,${h - 1} 1,${h - 23}V23Q1,1 23,1Z`, '#185180', 1.5);
  art += text('PRIMJER', w - 98, 15, 8, muted) + icon('settings', w - 33, 10, 18);
  if (type === 'Clock') {
    art += text('06:06', 15, 13, 18, white, 0.7) + text('24.12.', 32, 40, 10, muted);
    art += text('12°', 122, 18, 26, gold) + text('PULA', 214, 36, 12) + icon('partly', 267, 29, 29);
  } else if (type === 'Radar') {
    art += text('RADAR', 18, 14, 11) + group(70, 39, 1.72, scope);
    art += icon('refresh', 177, 9, 20) + text('06:06', 120, 14, 11, muted);
  } else if (type === 'Small') {
    art += text('PULA', 14, 14, 8) + text('12°', 15, 47, 29, gold) + icon('partly', 93, 35, 45);
    art += text('DANAS', 16, 96, 9, muted) + text(ranges[0], 16, 114, 15);
  } else if (type === 'ForecastClock') {
    art += text('24.12.', 17, 15, 10) + text('06:06', 74, 39, 38, white, 0.48);
    art += text('PULA', 17, 101, 14) + text('12°', 210, 94, 21, gold, 0.8) + icon('partly', 266, 86, 34);
    art += line('M14,128H298', muted);
    art += week(134, 76);
  } else {
    art += text('PULA', 16, 14, 12) + icon('partly', 11, 34, 41) + text('12°', 60, 42, 24, gold);
    art += icon('wind', 171, 40, 27) + text('8', 205, 48, 11) + line('M227,49H289M227,58H273', muted, 3);
    if (type === 'Overview') {
      art += group(156, 82, 1.4, scope);
      for (let i = 0; i < days.length; i++) {
        const y = 81 + i * 21;
        art += text(days[i], 16, y + 6, 8, muted) + icon(symbols[i], 62, y, 18) + text(ranges[i], 90, y + 5, 10);
      }
      art += line('M16,252L26,234L36,252ZM26,242V246M26,249V249.1', gold, 2) + line('M47,245H255', gold, 3);
    } else {
      art += week(80, 57);
    }
  }
  return vector(w, h, art);
}
module.exports = { previewImage, previewRadar };
