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
    await text('Sunce i Mjesec');
    await text('Mjerenja u blizini');
    await page.getByText('Upozorenja za Hrvatsku').click();
    await text('Provjeri na meteo.hr');
    await tab('Vrijeme');
    await button('Pretraži postaje');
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
    console.log('Radar zoom, narrow screen, persistence and offline cache passed');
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
