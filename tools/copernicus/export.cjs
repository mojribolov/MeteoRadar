// A portable, offline exhibit of the real Pula scene, without current weather or remote tiles.
const fs = require('node:fs');
const { loadPreview } = require('../../scripts/copernicus-preview.cjs');
const { files, config } = loadPreview(process.argv[2]);
const urls = {};
const points = [];
for (const [name, path] of files) {
  if (!name.startsWith('14/')) continue;
  const bytes = fs.readFileSync(path);
  if (bytes.readUInt16BE() !== 0xffd8) throw Error('Neispravan JPEG.');
  urls[name] = 'data:image/jpeg;base64,' + bytes.toString('base64');
  points.push(name.slice(0, -4).split('/').map(Number));
}
const xs = points.map((p) => p[1]),
  ys = points.map((p) => p[2]);
const left = Math.min(...xs),
  top = Math.min(...ys);
const right = Math.max(...xs) + 1,
  bottom = Math.max(...ys) + 1;
if (!points.length || Object.keys(urls).length !== (right - left) * (bottom - top))
  throw Error('Za pregled je potrebno cjelovito područje na razini 14.');

const resource = (name) => fs.readFileSync(require.resolve('leaflet/' + name), 'utf8');
const css = resource('dist/leaflet.css').replace(/url\(images\/[^)]+\)/g, 'none');
const leaflet = resource('dist/leaflet.js').replace(/\/\/# sourceMappingURL=.*/, '');
const html = `<!doctype html><html lang="hr"><head><meta charset="utf-8">
<title>MeteoRadar · Pula · ${config.label}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
<style>${css}
*{box-sizing:border-box}body{margin:0;color:#f5fbff;background:#081c28;font:15px/1.45 system-ui,sans-serif}
main{display:flex;flex-direction:column;height:100vh;height:100dvh;max-width:1480px;margin:auto}
header,footer{padding:14px clamp(14px,3vw,32px)}header{display:flex;align-items:center;justify-content:space-between;gap:12px}
h1,p{margin:0}h1{font-size:clamp(21px,3vw,28px);font-weight:550;letter-spacing:-.03em}
header p{font-size:13px;color:#bed3dd}.brand{font-size:11px;letter-spacing:.14em;color:#ffcf47;font-weight:700}
button{color:#dff7ff;background:#143848;border:1px solid #366375;border-radius:22px;min-height:44px;font:inherit;font-weight:600;cursor:pointer;padding:8px 18px}
button:hover,button:focus{background:#236179}
#map{flex:1;min-height:240px;background:#102e3a;isolation:isolate}
.leaflet-control-zoom a{width:44px!important;height:44px!important;line-height:44px!important;color:white;background:#0b283bea}
.leaflet-control-zoom a:hover,.leaflet-control-zoom a:focus{background:#225974;color:white}
.leaflet-control-zoom a.leaflet-disabled{background:#163749;color:#90b3bd}
.leaflet-bar{border:0!important;border-radius:14px;overflow:hidden}
.leaflet-control-scale-line{color:white;border-color:white;background:#081c28bf;font-size:12px;text-shadow:none}
footer{color:#adcad5;font-size:12px}a{color:#82d8ea}footer p:first-child{color:#f3f8fb;margin-bottom:4px;font-size:14px}
@media(max-height:500px){header,footer{padding:6px 12px}.brand,footer p:first-child{display:none}#map{min-height:130px}}
</style></head>
<body><main><header><div><div class="brand">METEORADAR</div><h1>Pula i okolica</h1>
<p>${config.label} · 10 m/px</p></div><button id="center">Centriraj</button></header>
<div id="map" aria-label="Satelitska snimka Pule" role="region"></div>
<footer><p>Pomakni kartu ili je povećaj s dva prsta. Prikaz radi bez interneta.</p>
${config.attribution} · <a target="_blank" rel="noopener noreferrer" href="${config.sourceUrl}">Izvor</a>
 · <a href="${config.licenseUrl}" target="_blank" rel="noopener noreferrer">Uvjeti</a></footer></main>
<!-- ${resource('LICENSE')} -->
<script>${leaflet.replace(/<\/script/gi, '<\\/script')}</script>
<script>
const maps=${JSON.stringify(urls)};
const map=L.map('map',{attributionControl:false,zoomControl:false,zoomSnap:.25,zoomDelta:.5,
  minZoom:11,maxZoom:14,maxBoundsViscosity:1,fadeAnimation:false});
const box=L.latLngBounds(map.unproject([${left * 256},${top * 256}],14),map.unproject([${right * 256},${bottom * 256}],14));
const imagery=L.TileLayer.extend({ getTileUrl(p){return maps['14/'+p.x+'/'+p.y+'.jpg'];} });
new imagery('',{bounds:box,noWrap:true,minNativeZoom:14,maxNativeZoom:14,maxZoom:14,keepBuffer:0}).addTo(map);
map.setMaxBounds(box);
function reset(){
  const z=Math.min(14,map.getBoundsZoom(box,true));
  map.setMinZoom(z);
  map.setView([44.8701,13.8495],Math.max(z,13.25),{animate:false});
}
reset();
L.control.zoom({position:'topright',zoomInTitle:'Povećaj',zoomOutTitle:'Smanji'}).addTo(map);
L.control.scale({imperial:false}).addTo(map);
document.getElementById('center').onclick=reset;
map.on('resize',reset);
</script></body></html>`;
fs.writeFileSync(process.argv[3], html, { flag: 'wx' });
