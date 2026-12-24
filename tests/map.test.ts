import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { parseIndex, minute, intensity, decode, directory, pixels } from '../src/radar/map/opera';
import { project, viewport, paint } from '../src/radar/map/projection';

const now = Date.parse('2026-12-24T05:42:00Z');
const href =
  'https://s3.r1.cloud.eumetsat.int/openradar-24h/2026/12/24/OPERA/COMP/OPERA@20261224T0530@0@RATE.tiff';
const item = {
  href,
  rel: 'items',
  type: 'image/tiff; application=geotiff; profile=cloud-optimized',
  length: 1827948,
};
test('Catalog validates dates, product, server and times independently and never invents missing frames', () => {
  const domain = {
    axes: { t: { values: ['2026-12-24T05:00:00Z', '2026-12-24T05:30:00Z', '2026-12-24T05:45:00Z'] } },
  };
  const link = (value: string) => ({ ...item, href: href.replace('0530', value) });
  const links = [
    item,
    link('0515'),
    link('0545'),
    link('0500'),
    item,
    { ...item, href: href.replace('cloud', 'example') },
  ];
  const frames = parseIndex({ links, domain }, now);
  assert.equal(frames.length, 2);
  assert.deepEqual(
    frames.map((f) => f.at),
    [now - 42 * minute, now - 12 * minute],
  );
  assert.throws(() => parseIndex({ links, domain }, now + 200 * minute));
  for (const bad of [
    href.replace('RATE', 'ACRR'),
    href.replace('cloud', 'example'),
    href.replace('/24/', '/23/'),
    href + '?q',
  ]) {
    assert.throws(() => parseIndex({ links: [{ ...item, href: bad }], domain }, now));
  }
  assert.throws(() => directory(new ArrayBuffer(8192), frames[0]));
});
test('Ellipsoidal projection matches PROJ for stations and OPERA grid corners', () => {
  for (const [lon, lat, x, y] of [
    [16.034, 45.822, 1209.866213, 1550.130597],
    [13.85, 44.86, 1127.638778, 1609.17727],
    [18.09, 42.7, 1307.523805, 1714.19406],
    [-39.5357864125, 67.02283276, 0, 0],
    [29.4210386, 31.98765, 1900, 2200],
  ]) {
    const xy = project(lon, lat);
    assert.ok(Math.abs(xy[0] - x) < 0.0001 && Math.abs(xy[1] - y) < 0.0001);
    const world = 256 * 2 ** 8;
    const left = world * (lon / 360 + 0.5) - 0.5,
      top = (world * (1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI)) / 2 - 0.5;
    const { lookup } = viewport(left, top, 8, 1, 1);
    if (x > 0 && x < 1900)
      assert.equal(
        lookup[0],
        (Math.floor(y / 512) * 4 + Math.floor(x / 512)) * pixels +
          (Math.floor(y) % 512) * 512 +
          (Math.floor(x) % 512),
      );
  }
});
test('DEFLATE reads the RATE band, keeps no-data separate from undetect and ignores the quality field', () => {
  const raw = new Float32Array(pixels * 2);
  raw.set([NaN, 1, -9999000, 1, 12, 0, 56, 0]);
  const packed = deflateSync(new Uint8Array(raw.buffer));
  const result = decode(Uint8Array.from(packed).buffer);
  assert.deepEqual([...result.slice(0, 4)], [0, 255, 6, 8]);
  assert.equal(intensity(0), 0);
  assert.equal(intensity(0.5), 2);
  assert.throws(() => decode(new ArrayBuffer(8)));
  assert.throws(() => decode(Uint8Array.from(packed.subarray(0, -2)).buffer));
  assert.equal(intensity(Math.fround(0.01)), 1);
  const data = new Uint8ClampedArray(16);
  paint(
    { lookup: new Int32Array([0, 1, 2, -1]), width: 4, height: 1, visible: new Set([0]) },
    new Map([[0, result]]),
    { data } as ImageData,
  );
  assert.equal(data[3], 0);
  assert.ok(data[7] > 0 && data[7] < 255);
  assert.equal(data[11], 255);
  assert.ok(data[15] > 0 && data[15] < 255);
});
