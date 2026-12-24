// Bundle the same local-only controller for the browser iframe and Android
// WebView. No CDN scripts or downloaded executable code inside the application.
const fs = require('node:fs'),
  path = require('node:path');
const root = path.join(__dirname, '..');
const defaultSatellite = require('../src/radar/satellite.json');
// The pilot renderer only returns HTML. Metro always writes the production source below.
function render(satellite = defaultSatellite) {
  const pilot = satellite !== defaultSatellite;
  const imageOrigin = pilot ? "'self'" : new URL(satellite.tiles).origin;
  const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
  const licenses = ['leaflet', 'pako']
    .map((pkg) => read('node_modules/' + pkg + '/LICENSE'))
    .join('\n\n');
  const tiles = process.env.MR_BASE_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  if (!/^https:\/\/[a-z0-9.-]+\/[a-zA-Z0-9_/{}.-]+$/.test(tiles)) throw Error('Invalid map endpoint');
  const code = require('esbuild').buildSync({
    entryPoints: [path.join(root, 'src/radar/map/main.ts')],
    bundle: true,
    format: 'iife',
    platform: 'browser',
    supported: { destructuring: true },
    target: ['chrome66', 'safari14'],
    minify: true,
    write: false,
    define: {
      MR_LICENSES: JSON.stringify(licenses),
      MR_TILES: JSON.stringify(tiles),
      MR_SATELLITE: JSON.stringify(satellite),
      MR_PILOT: String(pilot),
    },
  }).outputFiles[0].text;
  const style =
    read('node_modules/leaflet/dist/leaflet.css').replace(/url\(images\/[^)]+\)/g, 'none') +
    '\n' +
    read('src/radar/map/style.css');
  const content =
    '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">' +
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: " +
    new URL(tiles).origin +
    ' https://gibs.earthdata.nasa.gov ' +
    imageOrigin +
    ' blob:; connect-src https://maps.dwd.de https://api.meteogate.eu https://s3.r1.cloud.eumetsat.int">' +
    '<link rel="icon" href="data:,"><style>' +
    style +
    '</style><body>' +
    read('src/radar/map/view.html') +
    '<script>const MR_CONFIG=__MR_OPTIONS__;\n' +
    code.replace(/<\/script/gi, '<\\/script') +
    '</script>';
  return content;
}
function bundle() {
  const content = render();
  const output = path.join(root, 'src/radar/map.generated.ts');
  const source = 'export default ' + JSON.stringify(content) + ';\n';
  if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== source)
    fs.writeFileSync(output, source);
}
module.exports = bundle;
module.exports.render = render;
if (require.main === module) bundle();
