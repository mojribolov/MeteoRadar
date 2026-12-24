import test from 'node:test';
import assert from 'node:assert/strict';
import { amounts, colorize, hour, imageUrl, parseCapabilities, swatches } from '../src/radar/map/dwd';

// Shortened layer metadata from the DWD WMS for 24 December 2026.
const run = Date.parse('2026-12-24T00:00:00.000Z');
const now = run + 6.75 * hour;
const at = (hours: number) => new Date(run + hours * hour).toISOString();
const icon = 'Icon-eu_reg00625_fd_sl_TOTPREC01H';
const meteosat = 'Satellite_meteosat_1km_euat_rgb_day_hrv_and_night_ir108_3h';
function catalog(layer: string, range: string, model = '') {
  return `<WMS_Capabilities><Layer><Name>${layer}</Name><BoundingBox CRS="EPSG:3857"/>
    <Dimension name="time" default="current" units="ISO8601">${range}</Dimension>
    ${model}</Layer></WMS_Capabilities>`;
}
const ref = (offset: number) =>
  `<Dimension name="REFERENCE_TIME" default="${at(offset)}" units="ISO8601">${at(offset - 6)},${at(offset)}</Dimension>`;
const forecast = catalog(icon, `${at(-29)}/${at(78)}/PT1H`, ref(0));
const satellite = catalog(meteosat, `${at(-27)}/${at(6)}/PT3H`);
const area = { bbox: [1200000, 4800000, 2450000, 6300000], width: 400, height: 480 };

test('ICON-EU uses the advertised model run and only future hours in its published window', () => {
  const frames = parseCapabilities(forecast, 'forecast', now);
  assert.equal(frames.length, 72);
  for (const [i, frame] of frames.entries()) {
    assert.deepEqual(frame, { kind: 'forecast', at: run + (7 + i) * hour, run });
  }
  const short = catalog(icon, `${at(9)}/${at(10)}/PT1H`, ref(0));
  assert.deepEqual(
    parseCapabilities(short, 'forecast', now).map((f) => f.at),
    [run + 9 * hour, run + 10 * hour],
  );
  // The aggregate WMS extent can exceed the end of one individual run.
  const extended = catalog(icon, `${at(1)}/${at(90)}/PT1H`, ref(0));
  const limited = parseCapabilities(extended, 'forecast', run + 10 * hour);
  assert.equal(limited[limited.length - 1].at, run + 78 * hour);
});

test('Meteosat returns only observed three-hour slots in the last 24 hours', () => {
  const frames = parseCapabilities(satellite, 'satellite', now);
  assert.equal(frames.length, 8);
  for (const [i, frame] of frames.entries()) {
    assert.deepEqual(frame, { kind: 'satellite', at: run + (i * 3 - 15) * hour });
  }
  const extended = satellite.replace(at(6), at(12));
  assert.deepEqual(parseCapabilities(extended, 'satellite', now), frames);
  assert.throws(() => parseCapabilities(satellite, 'satellite', now + 24 * hour));
  assert.throws(() => parseCapabilities(satellite.replace('PT3H', 'PT1H'), 'satellite', now));
  assert.throws(() => parseCapabilities(satellite.replace(at(-27), at(-26)), 'satellite', now));
  assert.throws(() => parseCapabilities(satellite.replace(at(6), at(5)), 'satellite', now));
});

test('WMS rejects corrupt catalogs, wrong products, unknown or out-of-date model runs', () => {
  for (const bad of [
    '<html/>',
    satellite,
    forecast.slice(0, -2),
    forecast.replace('3857', '4326'),
    forecast.replace(at(-29), at(-28.5)),
    forecast.replace('PT1H', 'PT3H'),
    forecast.replace('PT1H', 'PT1H/extra'),
    forecast.replace(at(-29), at(79)),
    forecast.replace(ref(0), ''),
    forecast.replace(ref(0), ref(-6)),
    forecast.replace(ref(0), ref(12)),
    forecast.replace(ref(0), ref(3)),
    forecast.replace(at(-6) + ',' + at(0), at(-6)),
    forecast.replace(at(78), at(6)),
    ' '.repeat(200000) + forecast,
  ])
    assert.throws(() => parseCapabilities(bad, 'forecast', now));
  assert.throws(() => parseCapabilities(forecast, 'satellite', now));
});

test('GetMap fixes time and crop for both layers, and reference time only for the model', () => {
  const predicted = parseCapabilities(forecast, 'forecast', now)[0];
  const observed = parseCapabilities(satellite, 'satellite', now)[0];
  for (const frame of [predicted, observed]) {
    const url = new URL(imageUrl(frame, area));
    assert.equal(url.origin, 'https://maps.dwd.de');
    const params = url.searchParams;
    assert.equal(params.get('request'), 'GetMap');
    assert.equal(params.get('layers'), 'dwd:' + (frame.kind === 'forecast' ? icon : meteosat));
    assert.equal(params.get('srs'), 'EPSG:3857');
    assert.equal(params.get('bbox'), area.bbox.map((v) => v.toFixed(2)).join(','));
    assert.equal(params.get('format'), 'image/png');
    assert.equal(params.get('transparent'), 'true');
    assert.equal(params.get('width'), '400');
    assert.equal(params.get('height'), '480');
    assert.equal(params.get('time'), new Date(frame.at).toISOString());
    assert.equal(params.get('DIM_REFERENCE_TIME'), frame.kind === 'forecast' ? at(0) : null);
  }
  for (const changed of [
    { width: 0 },
    { height: 0 },
    { width: -1 },
    { height: 2.5 },
    { width: 20000 },
    { bbox: [1, 2, 3] },
    { bbox: [1, 2, 3, NaN] },
    { bbox: [3, 2, 1, 4] },
    { bbox: [1, 2, 3, 2] },
  ]) {
    assert.throws(() => imageUrl(predicted, { ...area, ...changed }));
  }
});

test('all 14 LAWA precipitation classes map to whole bins without changing alpha or transparent pixels', () => {
  // DWD GetLegendGraphic. The 40–60 class cannot be split at 50 mm.
  const classes = [
    [0.1, 0xc0c0c0],
    [2, 0xfefec0],
    [5, 0xfefe5b],
    [10, 0xcff200],
    [15, 0xa0d625],
    [20, 0x36c969],
    [25, 0x00d7d7],
    [30, 0x00a6dd],
    [40, 0x0000fe],
    [60, 0x9730c2],
    [80, 0xd926c7],
    [100, 0xfe0000],
    [130, 0xa00000],
    [160, 0x606060],
  ];
  assert.deepEqual(amounts, [0.1, 2, 5, 10, 15, 20, 30, 60]);
  assert.equal(new Set(swatches).size, amounts.length);
  for (const [lower, rgb] of classes) {
    const bin = amounts.filter((amount) => amount <= lower).length - 1;
    const rgba = new Uint8ClampedArray([rgb >> 16, (rgb >> 8) & 255, rgb & 255, 205]);
    colorize(rgba);
    assert.equal('#' + Buffer.from(rgba.subarray(0, 3)).toString('hex'), swatches[bin]);
    assert.equal(rgba[3], 205);
  }
  const transparent = new Uint8ClampedArray([255, 255, 255, 0, 0, 0, 0, 0]);
  colorize(transparent);
  assert.deepEqual([...transparent], [255, 255, 255, 0, 0, 0, 0, 0]);
  assert.throws(() => colorize(new Uint8ClampedArray([1, 2, 3, 255])));
});
