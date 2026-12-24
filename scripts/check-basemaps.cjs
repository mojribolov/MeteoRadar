// Run after npm run map. Only the visible basemap is fetched from the live sources.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const source = fs.readFileSync(path.join(__dirname, '../src/radar/map.generated.ts'), 'utf8');
const html = JSON.parse(
  source
    .trim()
    .replace(/^export default /, '')
    .replace(/;$/, ''),
);
const centers = {
  Hrvatska: undefined, // The app's national view, one step out.
  Istra: { lat: 45.18, lon: 13.9, name: 'Istra' },
  Pula: { lat: 44.87, lon: 13.85, name: 'Pula' },
};

// Keep a real HTTP origin, Referer and browser cache. Weather feeds have separate live tests.
const server = http.createServer((request, response) => {
  const place = request.url.slice(1);
  if (!Object.hasOwn(centers, place)) return response.writeHead(404).end();
  const options = { hr: true, station: centers[place], unit: '°C', speed: 'km/h' };
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "connect-src 'none'",
  });
  response.end(html.replace('__MR_OPTIONS__', JSON.stringify(options)));
});

async function checkTiles(page, place, zoom, mode = 'satellite') {
  const result = await page.waitForFunction(
    ({ zoom, mode }) => {
      const map = document.querySelector('#map');
      if (map.dataset.zoom !== String(zoom) || map.dataset.basemap !== mode) return;
      const satellite = mode === 'satellite';
      const domain = satellite ? 'tiles.maps.eox.at' : 'tile.openstreetmap.org';
      const bounds = map.getBoundingClientRect();
      const tiles = [];
      let area = 0;
      for (const img of map.querySelectorAll('img.leaflet-tile')) {
        const url = new URL(img.src);
        if (url.hostname !== domain) continue;
        if (satellite && !url.pathname.startsWith('/wmts/1.0.0/s2cloudless-2025_3857/default/g/')) {
          throw Error('Wrong satellite vintage: ' + img.src);
        }
        const r = img.getBoundingClientRect();
        const width = Math.min(r.right, bounds.right) - Math.max(r.left, bounds.left);
        const height = Math.min(r.bottom, bounds.bottom) - Math.max(r.top, bounds.top);
        if (width <= 0 || height <= 0) continue;
        if (!img.complete || !img.naturalWidth) return;
        area += width * height;
        tiles.push({
          path: url.pathname
            .replace(/\.(jpg|png)$/, '')
            .split('/')
            .slice(-3)
            .map(Number),
          native: [img.naturalWidth, img.naturalHeight],
          displayed: [r.width, r.height],
          interpolation: getComputedStyle(img).imageRendering,
        });
      }
      // Wait until Leaflet has removed the previous zoom and filled the entire viewport.
      if (tiles.length && Math.abs(area - bounds.width * bounds.height) < 1)
        return { tiles, dpr: devicePixelRatio };
    },
    { zoom, mode },
  );
  const { tiles, dpr } = await result.jsonValue();
  await result.dispose();
  assert.equal(await page.isVisible('#nasa'), mode === 'satellite' && zoom <= 9);
  assert.equal(await page.isVisible('#satCredit'), mode === 'satellite');
  if (zoom > 9) assert.equal(await page.locator('.outline img').count(), 0);
  assert.equal(await page.textContent('#satCredit'), 'EOX 2025');
  assert.match(await page.textContent('#satSource'), /Copernicus Sentinel data 2025/);
  assert.equal(
    await page.getAttribute('#satLicense', 'href'),
    'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  );
  const level = zoom + (dpr === 2 ? 1 : 0);
  const { lat, lon } = centers[place] || { lat: 45.16, lon: 16.2 };
  const x = Math.floor(((lon + 180) / 360) * 2 ** level);
  const y = Math.floor((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) * 2 ** (level - 1));
  const centerTile = mode === 'satellite' ? [level, y, x] : [level, x, y];
  assert.ok(
    tiles.some(({ path }) => path.join('/') === centerTile.join('/')),
    place + ' center',
  );
  for (const tile of tiles) {
    assert.equal(tile.path[0], level);
    assert.deepEqual(tile.native, [256, 256]);
    assert.deepEqual(tile.displayed, [256 / dpr, 256 / dpr]);
    assert.equal(tile.interpolation, 'auto');
  }
  console.log(place, mode, 'z' + zoom, 'DPR', dpr, tiles.length, 'tiles at z' + level);
}

async function run(browser, place, deviceScaleFactor) {
  const page = await browser.newPage({ viewport: { width: 393, height: 666 }, deviceScaleFactor });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  let streets = 0;
  page.on('request', (request) => {
    if (request.url().startsWith('https://tile.openstreetmap.org/')) streets++;
  });
  await page.goto('http://127.0.0.1:' + server.address().port + '/' + place);
  await checkTiles(page, place, place === 'Hrvatska' ? 7 : 8);
  if (place === 'Hrvatska') {
    for (const zoom of [6, 5]) {
      await page.click('#out');
      await checkTiles(page, place, zoom);
    }
  } else if (place === 'Istra') {
    await page.click('#in');
    await checkTiles(page, place, 9);
  }
  if (place === 'Pula') {
    const box = await page.locator('#map').boundingBox();
    // Wheel events in lines give Leaflet the same zoom steps on Linux and macOS.
    for (const [lines, zoom] of [
      [15, 11],
      [7, 13],
    ]) {
      await page.dispatchEvent('#map', 'wheel', {
        deltaMode: 1,
        deltaY: -lines,
        clientX: box.x + box.width / 2,
        clientY: box.y + box.height / 2,
      });
      await checkTiles(page, place, zoom);
    }
    assert.ok(await page.isDisabled('#in'));
    assert.equal(streets, 0);
    const select = async (id, mode) => {
      await page.click('#layers');
      await page.click('#' + id);
      assert.equal(await page.getAttribute('#' + id, 'aria-pressed'), 'true');
      await checkTiles(page, place, 13, mode);
    };
    await select('roads', 'standard');
    const count = streets;
    assert.ok(count > 0);
    const tile = await page.locator('img[src*="tile.openstreetmap.org"]').first().elementHandle();
    const palette = () => page.locator('.streets').evaluate((layer) => getComputedStyle(layer).filter);
    const light = await palette();
    await select('dark', 'dark');
    assert.notEqual(await palette(), light);
    assert.ok(await tile.evaluate((img) => img.isConnected));
    assert.equal(streets, count);
    await select('terrain', 'satellite');
    assert.equal(streets, count);
  }
  assert.deepEqual(errors, []);
  await page.close();
}

async function offline(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 660 } });
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  await page.route('https://**', (route) => route.abort());
  await page.goto('http://127.0.0.1:' + server.address().port + '/Pula');
  // Simulate unavailable imagery. A fallback must not overwrite the user's preference.
  await page.locator('#map[data-basemap="standard"]').waitFor();
  assert.ok(await page.isVisible('#mapFallback'));
  assert.equal(await page.evaluate(() => localStorage.getItem('meteoradar.basemap.v1')), null);
  await page.click('#layers');
  await page.click('#dark');
  await page.reload();
  await page.locator('#map[data-basemap="dark"]').waitFor();
  assert.equal(await page.isVisible('#mapFallback'), false);
  assert.deepEqual(errors, []);
  console.log('Offline fallback and persisted choice passed');
  await page.close();
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  try {
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    await offline(browser);
    await run(browser, 'Hrvatska', 1);
    await run(browser, 'Istra', 2);
    await run(browser, 'Pula', 2);
  } finally {
    await browser.close();
    server.close();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
