const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const address = process.env.PREVIEW_URL || 'http://127.0.0.1:4173';
async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const failures = [];
  try {
    const context = await browser.newContext({
      viewport: { width: 393, height: 873 },
      locale: 'hr-HR',
      geolocation: { latitude: 45.822, longitude: 16.034 },
      permissions: ['geolocation'],
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    page.on('pageerror', (err) => failures.push(err.message));
    const tab = (name) => page.getByRole('tab', { name, exact: true }).click();
    const button = (name) => page.getByRole('button', { name, exact: true }).click();
    const text = async (needle) => page.getByText(needle, { exact: false }).first().waitFor();
    await page.goto(address);
    await text('Postaja · Zagreb-Maksimir');
    await text('Sutra');
    const hourly = page.getByRole('button', { name: /^\d{2}\.\d{2}\. \d{2}:00 · / });
    await hourly.first().click();
    await text('Vjerojatnost oborine');
    await text('DHMZ · prognoza ažurirana');
    await hourly.first().click();
    await button('Sljedeći sati');
    await button('Prethodni sati');
    await button('Izbornik');
    await button('Zatvori');
    console.log('Hourly forecast, scrolling and menu passed');
    await page.getByText('Danas', { exact: true }).click();
    await text('Zagreb · DHMZ');
    assert.equal(await page.locator('[data-testid^="forecast-day-"]').count(), 7);
    await page.getByTestId('forecast-day-6').click();
    await text('DHMZ · model ažuriran');
    await text('Raspon se odnosi na prikazane termine');
    await page.getByTestId('forecast-day-6').click();
    await text('Sunce i Mjesec');
    await text('Mjerenja u blizini');
    await page.getByText('Upozorenja za Hrvatsku').click();
    await text('Provjeri na meteo.hr');
    await tab('Vrijeme');
    await button('Pretraži postaje');
    await page.getByText('Koristi moju lokaciju').locator('..').getByText('Zagreb-Maksimir').waitFor();
    await page.getByRole('textbox').fill('pula');
    await page.getByText('Pula-aerodrom', { exact: true }).click();
    await text('Postaja · Pula-aerodrom');
    await button('Dodaj u omiljene');
    await tab('Postavke');
    await button('Tamno');
    await button('°F');
    await button('m/s');
    await button('English');
    await tab('Locations');
    await text('Favourites');
    await page.getByText('Use my location').click();
    await text('Nearest station · Zagreb-Maksimir');
    console.log('Manual selection, favourites, units, language, GPS passed');
    await tab('Radar');
    const map = page.frameLocator('iframe[title="Interactive radar"]');
    const rain = map.locator('#rain[data-time]');
    const sample = async () => Number(await rain.getAttribute('data-time'));
    const loaded = async (except) => {
      await map.locator('#rain[data-time]:not([data-time="' + except + '"])').waitFor();
      return sample();
    };
    const latest = await sample();
    assert.ok(latest > Date.now() - 3 * 3600000 && latest <= Date.now());
    const station = map.locator('.station');
    assert.match(await station.innerText(), /Zagreb-Maksimir/);
    const start = await station.boundingBox();
    await page.mouse.move(90, 423);
    await page.mouse.down();
    await page.mouse.move(160, 455, { steps: 12 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    assert.ok((await station.boundingBox()).x > start.x + 45);
    await map.locator('#center').click();
    await map.locator('#in').click();
    await map.locator('img[src*="/9/"]').first().waitFor();
    await rain.waitFor();
    await map.locator('#time').press('ArrowLeft');
    const prior = await loaded(latest);
    assert.ok(prior < latest);
    await map.locator('#play').click();
    assert.equal(await loaded(prior), latest);
    await map.locator('#play').click();
    await map.locator('#layers').click();
    await map.locator('#opacity').press('ArrowLeft');
    assert.equal(await map.locator('#percent').innerText(), '70%');
    await map.locator('#layers').click();
    await button('Hide navigation');
    await button('Show navigation');
    await page.route('https://s3.r1.cloud.eumetsat.int/**', (r) => r.abort());
    await map.locator('#time').press('Home');
    await map.getByText('Frame unavailable', { exact: false }).waitFor();
    assert.equal(await rain.count(), 0);
    await map.locator('#time').press('End');
    assert.equal(await sample(), latest);
    await page.unroute('https://s3.r1.cloud.eumetsat.int/**');
    console.log(
      'Live OPERA observation, pan, zoom, timeline, playback, opacity, offline and recovery passed',
    );
    await button('DHMZ GIF');
    await button('Pause animation');
    await button('Play animation');
    await button('Full screen radar');
    await button('Zoom in');
    await text('150%');
    await button('Close');
    await tab('Weather');
    await page.setViewportSize({ width: 320, height: 660 });
    await page.reload();
    await text('Nearest station · Zagreb-Maksimir');
    await text('Tomorrow');
    assert.match(await page.locator('body').innerText(), /m\/s/);
    await page.route('**/dhmz/**', (route) => route.abort());
    await button('Refresh');
    await text('Source unreachable');
    await text('Zagreb-Maksimir');
    await hourly.first().waitFor();
    await page.reload();
    await text('Nearest station · Zagreb-Maksimir');
    const seventh = page.getByTestId('forecast-day-6');
    await seventh.getByText(/\*$/).waitFor();
    await seventh.click();
    await text('DHMZ · model updated');
    await text('The range covers the times shown');
    console.log('Radar zoom, narrow screen and seven-day forecast after an offline restart passed');
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await text('Mjerenja nisu dostupna');
    await page.unroute('**/dhmz/**');
    await page.getByText('Pokušaj ponovno', { exact: true }).click();
    await text('Sutra');
    console.log('First launch offline and recovery passed');
    assert.deepEqual(failures, []);
  } finally {
    await browser.close();
  }
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
