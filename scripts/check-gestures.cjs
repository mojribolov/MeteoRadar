const { chromium } = require('playwright');
const assert = require('node:assert/strict');
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const page = await browser.newPage({
    viewport: { width: 393, height: 873 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true,
    locale: 'hr-HR',
  });
  const failures = [];
  page.on('pageerror', (err) => failures.push(err.message));
  try {
    page.setDefaultTimeout(38000);
    await page.goto(process.env.PREVIEW_URL || 'http://127.0.0.1:4173');
    await page.getByText('Postaja · Zagreb-Maksimir').first().waitFor();
    await page.getByRole('tab', { name: 'Radar' }).tap();
    const map = page.frameLocator('iframe'),
      rain = map.locator('#rain[data-time]');
    await rain.waitFor();
    const cdp = await page.context().newCDPSession(page);
    async function touch(type, points) {
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id, force: 1, radiusX: 2, radiusY: 2 })),
      });
      await page.waitForTimeout(22);
    }
    async function pinch(k0, k1) {
      const points = (k) => [
        [196 - k, 404],
        [196 + k, 404],
      ];
      await touch('touchStart', points(k0));
      for (let k = 1; k <= 12; k++) await touch('touchMove', points(k0 + ((k1 - k0) * k) / 12));
      await touch('touchEnd', []);
      await page.waitForTimeout(860);
    }
    await pinch(144, 36);
    await map.locator('#map[data-zoom="6"]').first().waitFor();
    console.log('2-finger zoom 8 to 6 OK');
    const marker = map.locator('.station');
    const initial = await marker.boundingBox();
    await touch('touchStart', [[185, 224]]);
    for (let k = 1; k <= 16; k++) await touch('touchMove', [[185, 224 + k * 13]]);
    await page.waitForTimeout(180);
    await touch('touchEnd', []);
    await page.waitForTimeout(1500);
    await rain.waitFor();
    assert.ok((await marker.boundingBox()).y > initial.y + 120);
    console.log('Touch drag passed');
    await pinch(43, 90);
    await map.locator('#map[data-zoom="7"]').first().waitFor();
    await rain.waitFor();
    await page.waitForTimeout(1500);
    console.log('2-finger zoom 6 to 7 OK');
    const latest = Number(await rain.getAttribute('data-time'));
    const slider = await map.locator('#time').boundingBox();
    await touch('touchStart', [[slider.x + slider.width - 11, slider.y + 18]]);
    for (let k = 1; k <= 8; k++)
      await touch('touchMove', [[slider.x + slider.width - 11 - (k * slider.width) / 16, slider.y + 18]]);
    await touch('touchEnd', []);
    await rain.waitFor();
    assert.ok(Number(await rain.getAttribute('data-time')) < latest);
    assert.deepEqual(failures, []);
    console.log('Touch timeline passed');
  } catch (e) {
    console.error(e);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
