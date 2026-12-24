import * as L from 'leaflet';
import { minute, observations, Observation, RadarCache, thresholds, colors } from './opera';
import { viewport, paint, Screen } from './projection';

declare const MR_LICENSES: string;
declare const MR_TILES: string;
declare const MR_CONFIG: { hr: boolean; station?: { lat: number; lon: number; name: string } };
const { hr, station } = MR_CONFIG;
const t = (a: string, b: string) => (hr ? a : b);
const el = (id: string) => document.getElementById(id)!;
const slider = el('time') as HTMLInputElement,
  opacity = el('opacity') as HTMLInputElement;
const btn = (id: string) => el(id) as HTMLButtonElement;
function label(id: string, title: string) {
  el(id).setAttribute('aria-label', title);
  el(id).title = title;
}
function control(id: string, title: string, action: () => void) {
  label(id, title);
  el(id).onclick = action;
}
const fmt = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Zagreb',
  hour12: false,
  hour: '2-digit',
  minute: '2-digit',
});
const date = new Intl.DateTimeFormat('hr-HR', {
  timeZone: 'Europe/Zagreb',
  month: '2-digit',
  day: '2-digit',
});
const when = (at: number) => fmt.format(new Date(at));
const day = (at: number) => date.format(new Date(at));
const start: L.LatLngTuple = station ? [station.lat, station.lon] : [45.16, 16.2];
const zoom = station ? 8 : 7;
const map = L.map('map', {
  center: start,
  zoom,
  minZoom: 4,
  maxZoom: 13,
  zoomControl: false,
  attributionControl: false,
  maxBounds: [
    [30, -43],
    [75, 61],
  ],
  maxBoundsViscosity: 1,
  fadeAnimation: false,
});
const base = L.tileLayer(MR_TILES, { noWrap: true, updateWhenIdle: true, keepBuffer: 1 });
let missingMap = false,
  failedTile = false;
base.on('loading', () => {
  failedTile = false;
});
base.on('tileerror', () => {
  failedTile = true;
});
base.on('load', () => {
  missingMap = failedTile;
  notice();
});
if (station) {
  const title = document.createElement('span');
  title.textContent = station.name;
  title.title = t('DHMZ postaja', 'DHMZ station');
  L.circleMarker(start, {
    radius: 7,
    color: '#fff',
    weight: 3,
    fillColor: '#093652',
    fillOpacity: 1,
    pane: 'markerPane',
  })
    .bindTooltip(title, {
      permanent: true,
      opacity: 1,
      direction: 'top',
      className: 'station',
      offset: [0, -11],
    })
    .addTo(map);
}
const canvas = L.DomUtil.create(
  'canvas',
  'leaflet-zoom-hide',
  map.getPane('overlayPane'),
) as HTMLCanvasElement;
canvas.style.pointerEvents = 'none';
canvas.style.position = 'absolute';
canvas.id = 'rain';
const context = canvas.getContext('2d')!;
let screen: Screen | undefined, image: ImageData | undefined;
let origin: L.Point;
const cache = new RadarCache();
let frames: Observation[] = [],
  selected = 0,
  rendered: Observation | undefined;
let playing = false,
  moving = false,
  pending = false,
  discovering = false,
  indexFailed = false,
  frameFailed = false,
  paused = false;
let request: AbortController | undefined, discovery: AbortController | undefined;
let tick: number | undefined, debounce: number | undefined;
let lastCheck = 0;
function notice() {
  const view = el('notice');
  const msg = frameFailed
    ? t(
        'Snimka nije dostupna. Odaberi drugi termin ili DHMZ.',
        'Frame unavailable. Try another time or DHMZ.',
      )
    : indexFailed
      ? frames.length
        ? t('Osvježavanje nije uspjelo', 'Could not update')
        : t(
            'Radar nije dostupan. Pokušaj ponovno ili otvori DHMZ.',
            'Radar unavailable. Retry or open DHMZ.',
          )
      : missingMap
        ? t('Dio karte nije dostupan', 'Map partially unavailable')
        : !frames.length
          ? t('Tražim snimke…', 'Finding scans…')
          : pending && !rendered
            ? t('Učitavam snimku…', 'Loading scan…')
            : '';
  view.hidden = !msg;
  view.textContent = msg;
  view.classList.toggle('error', frameFailed || indexFailed || missingMap);
  document.body.classList.toggle('busy', pending || discovering);
  btn('refresh').disabled = discovering;
}
function timeLabel() {
  const f = rendered ?? frames[selected];
  el('clock').textContent = f ? when(f.at) : '--:--';
  el('date').textContent = f ? day(f.at) : '';
  el('kind').textContent = rendered
    ? t('Radarsko mjerenje', 'Radar observation')
    : frameFailed || indexFailed
      ? t('Nema snimke', 'No scan')
      : t('Učitavanje', 'Loading');
  el('stale').hidden = !f || Date.now() - f.at <= 45 * minute;
  el('stale').textContent =
    selected === frames.length - 1 ? t('Zastarjela snimka', 'Stale scan') : t('Ranija snimka', 'Past scan');
}
function track() {
  const end = frames.length - 1;
  slider.disabled = btn('play').disabled = end < 1;
  btn('previous').disabled = selected <= 0;
  btn('next').disabled = selected >= end;
  slider.max = String(Math.max(0, end));
  slider.value = String(selected);
  slider.style.setProperty('--fill', String(end > 0 ? (100 * selected) / end : 100) + '%');
  if (frames[selected])
    slider.setAttribute('aria-valuetext', day(frames[selected].at) + ' ' + when(frames[selected].at));
  const times = el('ticks');
  times.textContent = '';
  const positions = end < 0 ? [] : end < 2 ? [0, end] : [0, Math.floor(end / 2), end];
  for (const i of Array.from(new Set(positions))) {
    const span = document.createElement('span');
    span.textContent = when(frames[i].at);
    times.appendChild(span);
  }
  timeLabel();
}
function cancel() {
  window.clearTimeout(tick);
  window.clearTimeout(debounce);
  request?.abort();
  request = undefined;
  pending = false;
}
function play(on: boolean) {
  playing = on;
  window.clearTimeout(tick);
  label('play', on ? t('Pauziraj', 'Pause') : t('Pokreni animaciju', 'Play observations'));
  el('playShape').setAttribute('d', on ? 'M6 4h3v16H6ZM15 4h3v16h-3Z' : 'M7 4L20 12 7 20Z');
}
function redraw() {
  if (!screen || !image) {
    const size = map.getSize();
    origin = map.containerPointToLayerPoint([0, 0]);
    const corner = map.getPixelBounds().min!;
    const w = Math.min(3000, size.x),
      h = Math.min(2400, size.y);
    screen = viewport(corner.x, corner.y, map.getZoom(), w, h);
    image = context.createImageData(w, h);
  }
  return { screen, image };
}
function hide() {
  canvas.style.visibility = 'hidden';
  rendered = undefined;
  canvas.removeAttribute('data-time');
}
async function load() {
  const f = frames[selected];
  if (paused || moving || !f) return;
  cancel();
  const controller = (request = new AbortController());
  const timeout = window.setTimeout(() => controller.abort(), 35000);
  frameFailed = false;
  pending = true;
  notice();
  timeLabel();
  try {
    const view = redraw();
    const blocks = await cache.load(f, view.screen.visible, controller.signal);
    if (request !== controller) return;
    paint(view.screen, blocks, view.image);
    if (canvas.width !== view.screen.width) canvas.width = view.screen.width;
    if (canvas.height !== view.screen.height) canvas.height = view.screen.height;
    L.DomUtil.setPosition(canvas, origin);
    context.putImageData(view.image, 0, 0);
    canvas.style.visibility = 'visible';
    canvas.dataset.time = String(f.at);
    rendered = f;
    track();
    if (playing) tick = window.setTimeout(advance, selected === frames.length - 1 ? 1350 : 700);
  } catch {
    if (request !== controller) return;
    controller.abort();
    play(false);
    hide();
    frameFailed = true;
    track();
  } finally {
    window.clearTimeout(timeout);
    if (request === controller) {
      pending = false;
      request = undefined;
      notice();
      timeLabel();
    }
  }
}
function select(index: number, automatic = false) {
  if (!frames[index]) return;
  cancel();
  if (!automatic) {
    play(false);
    hide();
  }
  selected = index;
  frameFailed = false;
  if (!automatic) track();
  if (automatic) void load();
  else debounce = window.setTimeout(load, 85);
}
function advance() {
  select((selected + 1) % frames.length, true);
}
async function refresh(force = false) {
  if (paused || discovery || (!force && Date.now() - lastCheck < 5 * minute)) return;
  lastCheck = Date.now();
  const controller = (discovery = new AbortController());
  const timeout = window.setTimeout(() => controller.abort(), 20000);
  discovering = true;
  indexFailed = false;
  notice();
  try {
    const fresh = await observations(controller.signal);
    if (controller !== discovery) return;
    const previous = frames[selected];
    const keep =
      !force && previous && (playing || selected < frames.length - 1)
        ? fresh.findIndex((f) => f.at === previous.at)
        : -1;
    frames = fresh;
    cache.keep(fresh);
    selected = keep < 0 ? frames.length - 1 : keep;
    if (frames.length < 2) play(false);
    if (rendered?.at !== frames[selected].at) hide();
    track();
    void load();
  } catch {
    if (controller === discovery) indexFailed = true;
  } finally {
    window.clearTimeout(timeout);
    if (controller === discovery) {
      discovery = undefined;
      discovering = false;
      notice();
      timeLabel();
    }
  }
}
function activity(background: boolean) {
  if (background === paused) return;
  paused = background;
  if (background) {
    play(false);
    cancel();
    discovery?.abort();
    discovery = undefined;
    discovering = false;
  } else if (!frames.length || Date.now() - lastCheck > 5 * minute) void refresh(true);
  else void load();
}
map.on('movestart', () => {
  moving = true;
  cancel();
});
map.on('zoomstart', () => {
  hide();
});
map.on('moveend', () => {
  moving = false;
  cancel();
  screen = undefined;
  image = undefined;
  debounce = window.setTimeout(load, 90);
});
map.on('zoomend', () => {
  btn('in').disabled = map.getZoom() >= map.getMaxZoom();
  btn('out').disabled = map.getZoom() <= map.getMinZoom();
});
map.on('click', () => showInfo(false));
function showInfo(show: boolean) {
  el('info').hidden = !show;
  btn('layers').setAttribute('aria-expanded', String(show));
}
control('in', t('Povećaj kartu', 'Zoom in'), () => map.zoomIn());
control('out', t('Smanji kartu', 'Zoom out'), () => map.zoomOut());
control('center', t('Vrati na postaju', 'Recenter'), () => map.setView(start, zoom));
control('layers', t('Slojevi i legenda', 'Layers and legend'), () => showInfo(el('info').hidden));
control('refresh', t('Najnovija snimka', 'Latest scan'), () => {
  play(false);
  if (missingMap) base.redraw();
  void refresh(true);
});
control('previous', t('Prethodna snimka', 'Previous scan'), () => select(selected - 1));
control('next', t('Sljedeća snimka', 'Next scan'), () => select(selected + 1));
control('play', '', () => {
  play(!playing);
  if (playing) advance();
  else if (rendered) {
    const current = frames.findIndex((f) => f.at === rendered?.at);
    if (current >= 0) {
      cancel();
      selected = current;
      track();
      notice();
    }
  }
});
label('time', t('Vrijeme mjerenja', 'Observation time'));
slider.oninput = () => select(Number(slider.value));
el('about').textContent = t(
  'Jačina oborine prema radaru u mm/h. Izvorna mreža je 2 km. Vrijeme je prikazano za Zagreb. Točka označava postaju.',
  'Radar rain rate in mm/h. Native grid 2 km. Zagreb time. The dot marks the station.',
);
el('missing').textContent = t('Bez radarskog podatka', 'No radar data');
el('changes').textContent = t(
  'MeteoRadar · reprojekcija i bojenje',
  'MeteoRadar · reprojected and colorized',
);
el('libraries').textContent = t('Licence biblioteka', 'Library licences');
el('credits').textContent = MR_LICENSES;
el('opacityTitle').textContent = t('Vidljivost oborine', 'Radar opacity');
function opacityChange() {
  el('percent').textContent = opacity.value + '%';
  canvas.style.opacity = String(Number(opacity.value) / 100);
  opacity.style.setProperty('--fill', (Number(opacity.value) - 10) / 0.9 + '%');
}
opacity.oninput = opacityChange;
opacityChange();
thresholds.forEach((value, i) => {
  const label = document.createElement('span');
  label.textContent =
    (hr ? String(value).replace('.', ',') : String(value)) + (i === thresholds.length - 1 ? '+' : '');
  label.style.borderColor = colors[i];
  el('scale').appendChild(label);
});
document.querySelectorAll('a').forEach((a) => {
  a.rel = 'noopener';
  a.target = '_blank';
});
document.addEventListener('visibilitychange', () => activity(document.hidden));
Object.assign(window, { radarActive: (active: boolean) => activity(!active) });
window.addEventListener('online', () => {
  if (missingMap) base.redraw();
  void refresh(true);
});
window.setInterval(() => {
  if (!paused) {
    timeLabel();
    void refresh();
  }
}, 30000);
if (typeof ResizeObserver !== 'undefined')
  new ResizeObserver(() => map.invalidateSize()).observe(el('map'));
base.addTo(map);
play(false);
void refresh();
