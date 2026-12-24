import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basemapChoice, maxMapZoom, tileGrid } from '../src/radar/map/tileGrid';

test('Map and tile levels stay within native coverage on normal and dense screens', () => {
  for (const [provider, limit] of [
    ['satellite', 14],
    ['streets', 19],
    ['outlines', 9],
  ] as const) {
    for (const ratio of [1, 1.25, 1.5, 2, 3, 4]) {
      const grid = tileGrid(provider, ratio);
      const highDensity = ratio >= 1.5 && provider !== 'outlines';
      assert.equal(grid.detectRetina, false);
      assert.equal(grid.maxZoom, provider === 'outlines' ? 9 : maxMapZoom);
      assert.equal(grid.maxNativeZoom + grid.zoomOffset, limit);
      assert.equal(grid.tileSize, highDensity ? 128 : 256);
      assert.equal(grid.updateWhenZooming, false);
      assert.equal(grid.updateWhenIdle, true);
      assert.ok(grid.keepBuffer <= 1);
      for (let z = 4; z <= grid.maxZoom; z++) {
        const requested = Math.min(z, grid.maxNativeZoom) + grid.zoomOffset;
        assert.ok(requested >= z && requested <= limit);
        // Same extent in CSS pixels, independent of source pixel density.
        assert.equal(grid.tileSize * 2 ** requested, 256 * 2 ** z);
      }
    }
  }
  assert.equal(maxMapZoom, 13);
});

test('Data Saver and 2G keep native 1:1 tiles and no extra buffer', () => {
  for (const type of ['satellite', 'streets'] as const) {
    for (const network of [{ saveData: true }, { effectiveType: 'slow-2g' }, { effectiveType: '2g' }]) {
      const grid = tileGrid(type, 3, network);
      assert.equal(grid.tileSize, 256);
      assert.equal(grid.zoomOffset, 0);
      assert.equal(grid.keepBuffer, 0);
    }
    assert.equal(tileGrid(type, 3, { effectiveType: '4g' }).zoomOffset, 1);
  }
});

test('Only valid saved basemaps are restored', () => {
  for (const value of ['satellite', 'standard', 'dark']) assert.equal(basemapChoice(value), value);
  for (const value of [null, '', 'terrain', 'https://example.org']) {
    assert.equal(basemapChoice(value), 'satellite');
  }
});
