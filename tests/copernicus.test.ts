import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
const { parseManifest, loadPreview, server } = require('../scripts/copernicus-preview.cjs');
const { render } = require('../scripts/map.cjs');

const scene = {
  source:
    'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_33TVK_20260814_1_L2A',
  product: 'S2A_33TVK_20260814_1_L2A',
  attribution: 'Contains modified Copernicus Sentinel data (2026)',
  year: 2026,
  sourceResolutionM: 10,
  acquired: '2026-08-14T10:08:36.823000Z',
  crs: 'EPSG:3857',
  tileSize: 256,
  scheme: 'xyz',
  tiles: ['14/8822/5902.jpg'],
};

test('Preview dates and origins distinguish the L2A acquisition and L3 quarter', () => {
  const product = 'Sentinel-2_mosaic_2026_Q3_33TVK_0_0';
  const mosaic = {
    ...scene,
    product,
    source:
      'https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-global-mosaics/items/' +
      product,
    start: '2026-07-01T00:00:00Z',
    end: '2026-09-30T23:59:59Z',
  };
  assert.match(parseManifest(mosaic).hr, /srpnja do rujna/);
  assert.match(parseManifest(scene).hr, /14. kolovoza/);
  for (const invalid of [
    { ...mosaic, start: scene.acquired },
    { ...scene, synthetic: true },
    { ...scene, product },
    { ...scene, year: 2025 },
    { ...scene, source: 'https://example.org/' },
    { ...scene, tileSize: 512 },
    { ...scene, scheme: 'tms' },
    { ...scene, crs: 'EPSG:4326' },
    { ...scene, tiles: [] },
    { ...scene, tiles: ['13/8200/0.jpg'] },
    { ...scene, tiles: ['../../secret.jpg'] },
  ])
    assert.throws(() => parseManifest(invalid));
});

test('Local XYZ pilot cannot overwrite or leak into the default EOX 2025 WMTS map', () => {
  const preview = render(parseManifest(scene));
  assert.ok(preview.includes('/tiles/{z}/{x}/{y}.jpg'));
  assert.ok(preview.includes(scene.attribution));
  assert.ok(!preview.includes('tiles.maps.eox.at'));
  const production = render();
  assert.ok(production.includes('s2cloudless-2025_3857/default/g/{z}/{y}/{x}.jpg'));
  assert.ok(production.includes('CC BY-NC-SA 4.0'));
  assert.ok(!production.includes(scene.product) && !production.includes('s2cloudless_3857/'));
});

test('Local preview refuses linked directories and only serves listed tiles', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'mr-pilot-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(scene));
  symlinkSync(dir, join(dir, '14'), 'junction');
  assert.throws(() => loadPreview(dir));
  const service: Server = server({ files: new Map(), radar: '', config: parseManifest(scene) });
  await new Promise<void>((resolve) => service.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    service.close();
  });
  const base = 'http://127.0.0.1:' + (service.address() as AddressInfo).port;
  assert.equal((await fetch(base + '/')).status, 200);
  assert.equal((await fetch(base + '/manifest.json')).status, 404);
  assert.equal((await fetch(base + '/tiles/14/8822/5902.jpg')).status, 404);
  assert.equal((await fetch(base + '/tiles/%2e%2e%2Fsecret.jpg')).status, 404);
  assert.equal((await fetch(base + '/', { method: 'POST' })).status, 403);
});
