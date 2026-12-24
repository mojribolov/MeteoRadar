// Local integration test. Only generated 33TVK tiles may be served. No changes to the APK.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { render } = require('./map.cjs');
const scene = 'S2A_33TVK_20260814_1_L2A';
const mosaic = 'Sentinel-2_mosaic_2026_Q3_33TVK_0_0';
const credit = 'Contains modified Copernicus Sentinel data (2026)';
const licenseUrl =
  'https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice';
const position = { lat: 44.87, lon: 13.85, name: 'Pula' };

function parseManifest(meta) {
  const single = meta.product === scene;
  const sourceUrl = single
    ? 'https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/' + scene
    : 'https://stac.dataspace.copernicus.eu/v1/collections/sentinel-2-global-mosaics/items/' +
      mosaic;
  if (
    (!single && meta.product !== mosaic) ||
    meta.synthetic ||
    meta.attribution !== credit ||
    meta.source !== sourceUrl ||
    meta.year !== 2026 ||
    meta.sourceResolutionM !== 10 ||
    meta.crs !== 'EPSG:3857' ||
    meta.tileSize !== 256 ||
    meta.scheme !== 'xyz' ||
    !Array.isArray(meta.tiles) ||
    !meta.tiles.length ||
    (single
      ? !meta.acquired?.startsWith('2026-08-14T')
      : !meta.start?.startsWith('2026-07-01T') || !meta.end?.startsWith('2026-09-30T'))
  ) {
    throw Error('Neodgovarajuća snimka ili metapodaci.');
  }
  for (const tile of meta.tiles) {
    if (typeof tile !== 'string' || !/^(11|12|13|14)\/\d{1,5}\/\d{1,5}\.jpg$/.test(tile))
      throw Error('Neispravna putanja pločice.');
    const [z, x, y] = tile.slice(0, -4).split('/').map(Number);
    if (x >= 2 ** z || y >= 2 ** z) throw Error('Pločica izvan mreže.');
  }
  return {
    tiles: '/tiles/{z}/{x}/{y}.jpg',
    label: single ? 'Sentinel-2 · 14. 8. 2026.' : 'Sentinel-2 · 3. tromj. 2026.',
    homepage: 'https://dataspace.copernicus.eu/',
    attribution: credit,
    sourceUrl,
    license: 'Copernicus Sentinel',
    licenseUrl,
    hr: single
      ? 'Pula, jedna snimka od 14. kolovoza 2026.'
      : 'Pula, mozaik od srpnja do rujna 2026.',
    en: single ? 'Pula, one scene from 14 August 2026.' : 'Pula, July to September 2026 mosaic.',
  };
}

function loadPreview(directory) {
  const root = fs.realpathSync(directory);
  function checked(name) {
    const file = path.join(root, name);
    if (fs.realpathSync(file) !== file || !fs.statSync(file).isFile())
      throw Error('Očekuje se obična datoteka bez poveznica.');
    return file;
  }
  const meta = JSON.parse(fs.readFileSync(checked('manifest.json'), 'utf8'));
  const config = parseManifest(meta);
  const files = new Map(meta.tiles.map((tile) => [tile, checked(tile)]));
  const options = { hr: true, station: position, unit: '°C', speed: 'km/h' };
  const radar = render(config).replace('__MR_OPTIONS__', JSON.stringify(options));
  return { files, radar, config };
}

function server({ files, radar, config }) {
  const wrapper = `<!doctype html><html lang="hr"><meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>MeteoRadar · Pula</title><style>
  body{background:#071d2c;color:white;text-align:center;font:15px system-ui;margin:auto;max-width:390px}
  iframe{width:100%;height:min(75vh,650px);border:0}p{margin:12px}
  </style><p>${config.hr}</p>
  <iframe src="/radar" title="Lokalna provjera podloge"></iframe>
  <p>Snimka pokriva dio Pule i okolice. Izvan dostupnih pločica prikazuje se standardna karta. Za povratak osvježi stranicu.</p>
  <p>${config.attribution}</p></html>`;
  return http.createServer((req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    if (req.method !== 'GET' || req.headers.host !== '127.0.0.1:' + req.socket.localPort)
      return res.writeHead(403).end();
    if (req.url === '/' || req.url === '/radar') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(req.url === '/' ? wrapper : radar);
    }
    const file = req.url.startsWith('/tiles/') && files.get(req.url.slice(7));
    if (!file) return res.writeHead(404).end();
    res.setHeader('Content-Type', 'image/jpeg');
    fs.createReadStream(file)
      .on('error', () => res.destroy())
      .pipe(res);
  });
}
module.exports = { parseManifest, loadPreview, server };
if (require.main === module) {
  if (!process.argv[2]) throw Error('Navedi mapu koja sadrži manifest.json i pločice.');
  const preview = loadPreview(process.argv[2]);
  server(preview).listen(4174, '127.0.0.1', () =>
    console.log(preview.config.hr, 'http://127.0.0.1:4174/'),
  );
}
