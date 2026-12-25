import * as L from 'leaflet';
import { basemaps } from './basemaps';
import { maxMapZoom } from './tileGrid';
import { minute, observations, Observation, RadarCache, thresholds, colors } from './opera';
import { viewport, paint, Screen } from './projection';

declare const MR_LICENSES: string;
declare const MR_TILES: string;
import { cities, MapConfig } from './cities';
import { discover, amounts, swatches, hour, ImageCache, WmsFrame } from './dwd';
import { buildFrames, product, periods, Frame } from './timeline';
declare const MR_CONFIG: MapConfig;
declare const MR_SATELLITE: typeof import('../satellite.json');
declare const MR_PILOT: boolean;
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
const zoom = MR_PILOT ? maxMapZoom : station ? 8 : 7;
const map = L.map('map', {
  center: start,
  zoom,
  minZoom: 4,
  maxZoom: maxMapZoom,
  zoomControl: false,
  attributionControl: false,
  maxBounds: [
    [30, -43],
    [75, 61],
  ],
  maxBoundsViscosity: 1,
  fadeAnimation: false,
});
const updateCities = cities(map, MR_CONFIG, when);
let missingMap = false;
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
const imagery = new ImageCache();
let scans: Observation[] = [],
  prediction: WmsFrame[] = [],
  satellites: WmsFrame[] = [];
let period = 'recent',
  step: 15 | 30 = 15;
let frames: Frame[] = [],
  selected = 0,
  rendered: Frame | undefined;
let catalog: AbortController | undefined;
let modelChecked = 0,
  modelError = false;
let playing = false,
  moving = false,
  pending = false,
  discovering = false,
  indexFailed = false,
  frameFailed = false,
  paused = false;
let request: AbortController | undefined, discovery: AbortController | undefined;
let tick: number | undefined, debounce: number | undefined;
let lastCheck = 0,
  lastRadarCheck = 0;
function notice() {
  const view = el('notice');
  const msg =
    period === 'satellite' && indexFailed
      ? t('Satelit nije dostupan', 'Satellite unavailable')
      : frameFailed
        ? t(
            'Snimka nije dostupna. Odaberi drugi termin ili DHMZ.',
            'Frame unavailable. Try another time or DHMZ.',
          )
        : indexFailed && period !== 'satellite' && period !== 'recent' && period !== 'history'
          ? t('Prognoza nije dostupna', 'Forecast unavailable')
          : indexFailed
            ? frames.length
              ? t('Osvježavanje nije uspjelo', 'Could not update')
              : t(
                  'Radar nije dostupan. Pokušaj ponovno ili otvori DHMZ.',
                  'Radar unavailable. Retry or open DHMZ.',
                )
            : missingMap
              ? t('Dio karte nije dostupan', 'Map partially unavailable')
              : !frames.length && discovering
                ? t('Tražim snimke…', 'Finding scans…')
                : !frames.length
                  ? t('Nema dostupnih termina', 'No times available')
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
  const latest = scans[scans.length - 1];
  const available = latest && Date.now() - latest.at <= 24 * hour;
  const current = available && Date.now() - latest.at <= 45 * minute;
  el('recentLabel').textContent = current ? t('Sada', 'Now') : 'Radar';
  el('recentTime').textContent = available ? when(latest.at) : '';
  el('recentTime').hidden = !available;
  const atLatest = !!available && period === 'recent' && f === latest && !frameFailed;
  btn('recent').setAttribute('aria-pressed', String(atLatest));
  btn('recent').classList.toggle('old', !!available && !current);
  el('clock').textContent = f ? when(f.at) : '--:--';
  el('date').textContent = f ? day(f.at) : '';
  const source = product(f);
  const model = source === 'forecast',
    sat = source === 'satellite';
  el('kind').textContent =
    f && !frameFailed
      ? model
        ? t('Prognoza · ICON-EU', 'Forecast · ICON-EU')
        : sat
          ? t('Satelit · Meteosat', 'Satellite · Meteosat')
          : t('Radarsko mjerenje', 'Radar observation')
      : frameFailed || indexFailed
        ? t('Nema snimke', 'No scan')
        : t('Učitavanje', 'Loading');
  document.body.classList.toggle('forecast', model);
  el('credit').textContent =
    (model ? 'DWD ICON-EU' : sat ? 'EUMETSAT / DWD' : 'EUMETNET OPERA') + ' · CC BY 4.0';
  el('nodata').hidden = source !== 'radar';
  const elapsed = f ? Date.now() - f.at : 0;
  el('stale').hidden = !f || (model ? elapsed < 0 : elapsed <= (sat ? 4 * hour : 45 * minute));
  el('stale').textContent = model
    ? t('Ranija prognoza', 'Past forecast')
    : f?.at === (sat ? satellites : scans).slice(-1)[0]?.at
      ? t('Zastarjela snimka', 'Stale scan')
      : t('Ranija snimka', 'Past scan');
  el('details').textContent = model
    ? t(
        'DWD ICON-EU · ukupno mm u prethodnom satu. Početak modela ',
        'DWD ICON-EU · total mm in the preceding hour. Model run ',
      ) +
      day(prediction[0]?.run ?? 0) +
      ' ' +
      when(prediction[0]?.run ?? 0)
    : sat
      ? t('Meteosat RGB/IR · snimke svaka 3 sata.', 'Meteosat RGB/IR · images every 3 hours.')
      : t(
          'OPERA · radarska procjena jačine oborine u mm/h na mreži 2 km.',
          'OPERA · estimated rain rate in mm/h on a 2 km grid.',
        );
  const scale = el('scale');
  el('legend').hidden = sat;
  el('satLabel').hidden = !sat;
  el('steps').hidden = period !== 'recent' && period !== 'history';
  if (scale.dataset.source !== source) {
    scale.dataset.source = source;
    scale.textContent = '';
    el('units').textContent = model ? 'mm/1h' : 'mm/h';
    const levels = model ? amounts : thresholds;
    levels.forEach((value, i) => {
      const item = document.createElement('span');
      item.textContent =
        (hr ? String(value).replace('.', ',') : String(value)) + (i === levels.length - 1 ? '+' : '');
      item.style.borderColor = (model ? swatches : colors)[i];
      scale.appendChild(item);
    });
  }
}
function tabs() {
  const bar = el('periodOptions');
  bar.textContent = '';
  for (const { id, title } of [
    { id: 'history', title: '−24 h' },
    ...periods(prediction, Date.now(), hr),
  ]) {
    const option = document.createElement('button');
    option.dataset.period = id;
    option.textContent = title;
    option.setAttribute('aria-pressed', String(period === id));
    option.onclick = () => changePeriod(id);
    bar.appendChild(option);
  }
  el('short').setAttribute('aria-pressed', String(step === 15));
  el('long').setAttribute('aria-pressed', String(step === 30));
  el('satellite').setAttribute('aria-pressed', String(period === 'satellite'));
  if (period === 'recent' && !prediction.length) {
    const status = document.createElement('button');
    status.textContent = modelError
      ? t('Ponovi prognozu', 'Retry forecast')
      : t('Prognoza…', 'Forecast…');
    status.disabled = !modelError;
    status.onclick = () => void modelCatalog(true);
    bar.appendChild(status);
  }
  el('model').textContent = modelError
    ? t('Prognoza oborina nije dostupna.', 'Precipitation forecast unavailable.')
    : '';
}
function rebuild(keep?: Frame) {
  const list = buildFrames(period, step, scans, prediction, satellites, Date.now());
  const radar = list.filter((f) => product(f) === 'radar').length;
  // Never substitute the next model hour when returning to missing observations.
  frames = period === 'recent' && !radar ? [] : list;
  const same = keep ? frames.findIndex((f) => f.at === keep.at && product(f) === product(keep)) : -1;
  selected =
    same >= 0 ? same : period === 'satellite' ? Math.max(0, frames.length - 1) : Math.max(0, radar - 1);
  if (frames.length < 2) play(false);
  if (rendered !== frames[selected]) hide();
  tabs();
  track();
}
function changePeriod(value: string) {
  play(false);
  cancel();
  discovery?.abort();
  discovery = undefined;
  discovering = false;
  period = value;
  const reindex =
    value === 'satellite' ||
    value === 'history' ||
    (value === 'recent' && (!scans.length || Date.now() - lastRadarCheck >= 5 * minute));
  if (value === 'satellite') satellites = [];
  // Keep the most recent validated OPERA scans if the history request is interrupted.
  if (value === 'history') hide();
  indexFailed = false;
  frameFailed = false;
  rebuild();
  notice();
  if (value === 'recent' && modelError) void modelCatalog(true);
  if (!reindex || value === 'recent') void load();
  if (reindex) void refresh(true);
}
function track() {
  const end = frames.length - 1;
  slider.disabled = btn('play').disabled = end < 1;
  btn('previous').disabled = selected <= 0;
  btn('next').disabled = selected >= end;
  slider.max = String(Math.max(0, end));
  slider.value = String(selected);
  const boundary = frames.findIndex((f) => product(f) === 'forecast');
  const latest = scans.length ? frames.indexOf(scans[scans.length - 1]) : -1;
  const marker = el('lastScan');
  marker.hidden = latest < 0 || end < 1;
  if (!marker.hidden) marker.style.left = (100 * latest) / end + '%';
  slider.style.setProperty(
    '--split',
    (boundary < 0 ? 100 : Math.max(0, (100 * (boundary - 0.5)) / Math.max(end, 1))) + '%',
  );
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
  label('play', on ? t('Pauziraj', 'Pause') : t('Pokreni animaciju', 'Play animation'));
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
  updateCities();
  canvas.removeAttribute('data-time');
  canvas.removeAttribute('data-product');
}
async function load() {
  const f = frames[selected];
  if (paused || moving || !f) return;
  cancel();
  const controller = (request = new AbortController());
  const timeout = window.setTimeout(() => controller.abort(), 45000);
  frameFailed = false;
  pending = true;
  notice();
  timeLabel();
  try {
    const view = redraw();
    const { width, height } = view.screen;
    let painted: ImageData;
    if ('kind' in f) {
      const a = L.CRS.EPSG3857.project(map.containerPointToLatLng([0, height]));
      const b = L.CRS.EPSG3857.project(map.containerPointToLatLng([width, 0]));
      if (f.kind === 'forecast' && (a.x < -2619486 || b.x > 6960946 || a.y < 3435444 || b.y > 11243868))
        throw Error('Outside ICON coverage');
      painted = await imagery.load(f, { bbox: [a.x, a.y, b.x, b.y], width, height }, controller.signal);
    } else {
      const blocks = await cache.load(f, view.screen.visible, controller.signal);
      if (request !== controller) return;
      paint(view.screen, blocks, view.image);
      painted = view.image;
    }
    if (request !== controller) return;

    if (canvas.width !== view.screen.width) canvas.width = view.screen.width;
    if (canvas.height !== view.screen.height) canvas.height = view.screen.height;
    L.DomUtil.setPosition(canvas, origin);
    context.putImageData(painted, 0, 0);
    canvas.style.visibility = 'visible';
    canvas.dataset.time = String(f.at);
    canvas.dataset.product = product(f);
    rendered = f;
    updateCities(f.at, product(f) === 'forecast');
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
async function modelCatalog(force = false) {
  if (paused || catalog || (!force && Date.now() - modelChecked < 30 * minute)) return;
  const controller = (catalog = new AbortController());
  modelChecked = Date.now();
  modelError = false;
  tabs();
  const timeout = window.setTimeout(() => controller.abort(), 45000);
  try {
    const fresh = await discover('forecast', controller.signal);
    if (controller !== catalog) return;
    prediction = fresh;
    modelError = false;
    tabs();
    if (period !== 'satellite' && period !== 'history' && (period !== 'recent' || scans.length)) {
      if (period !== 'recent' && !periods(prediction, Date.now(), hr).some((day) => day.id === period))
        period = 'recent';
      const keep = frames[selected];
      if (keep && product(keep) === 'radar' && pending) {
        rebuild(keep);
        return;
      }
      cancel();
      rebuild(keep);
      if (!rendered || playing) void load();
    }
  } catch {
    if (controller === catalog) {
      modelError = true;
      modelChecked = Date.now() - 25 * minute;
      tabs();
    }
  } finally {
    window.clearTimeout(timeout);
    if (controller === catalog) catalog = undefined;
  }
}
async function refresh(force = false) {
  if (paused || discovery || (!force && Date.now() - lastCheck < 5 * minute)) return;
  lastCheck = Date.now();
  if (period !== 'recent' && period !== 'history' && period !== 'satellite') {
    await modelCatalog(force);
    if (force && frames.length) select(0);
    return;
  }
  const controller = (discovery = new AbortController());
  const timeout = window.setTimeout(() => controller.abort(), 45000);
  discovering = true;
  indexFailed = false;
  notice();
  try {
    const latestTime = (period === 'satellite' ? satellites : scans).slice(-1)[0]?.at;
    if (period === 'satellite') {
      const fresh = await discover('satellite', controller.signal);
      if (controller !== discovery) return;
      satellites = fresh;
    } else {
      const fresh = await observations(controller.signal, Date.now(), period === 'history');
      if (controller !== discovery) return;
      scans = fresh;
      lastRadarCheck = Date.now();
      cache.keep(fresh);
    }
    const previous = frames[selected];
    const keep = !force && (playing || previous?.at !== latestTime) ? previous : undefined;
    cancel();
    rebuild(keep);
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
    catalog?.abort();
    catalog = undefined;
    modelChecked = 0;
    discovery?.abort();
    discovery = undefined;
    discovering = false;
  } else {
    void modelCatalog();
    if (!frames.length || Date.now() - lastCheck > 5 * minute) void refresh(true);
    else void load();
  }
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
control('recent', t('Zadnje mjerenje', 'Latest observation'), () => changePeriod('recent'));
control('refresh', t('Osvježi prikaz', 'Refresh view'), () => {
  play(false);
  retryMap(missingMap);
  if (period === 'recent' || period === 'history') void modelCatalog(true);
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
label('weather', t('Vrijeme u gradovima', 'City weather'));
label('rainOnly', t('Samo oborine', 'Precipitation only'));
label('temperature', t('Temperatura', 'Temperature'));
label('wind', t('Vjetar, smjer iz kojeg puše', 'Wind, direction of origin'));
control('satellite', t('Satelitske snimke', 'Satellite images'), () =>
  changePeriod(period === 'satellite' ? 'recent' : 'satellite'),
);
for (const [id, value] of [
  ['short', 15],
  ['long', 30],
] as const)
  control(id, value + ' min', () => {
    play(false);
    cancel();
    step = value;
    rebuild(frames[selected]);
    void load();
  });
el('baseTitle').textContent = t('Podloga karte', 'Basemap');
el('terrain').textContent = t('Satelitska', 'Satellite');
el('roads').textContent = t('Standardna', 'Standard');
el('dark').textContent = t('Tamna', 'Dark');
el('mapFallback').textContent = t('Satelitska podloga nije dostupna', 'Satellite basemap unavailable');
el('satLabel').textContent = t('Meteosat · svaka 3 sata', 'Meteosat · every 3 hours');
el('about').textContent = t(
  'Vrijeme za Zagreb. Plava crta označava mjerenja, žuta prognozu. Trokut iznad trake pokazuje zadnje radarsko mjerenje. Dodirni tipku s tim vremenom za povratak. Oznake DHMZ-a prikazuju vrijeme postaje ili prognozu za mjesto u odabranom satu. ' +
    MR_SATELLITE.hr +
    ' Snimke naoblake potraži na zasebnoj traci Meteosata.',
  'Zagreb time. Blue marks observations, yellow shows forecasts. The triangle above the slider marks the latest radar observation. Tap the button with that time to return. DHMZ labels show station readings with their own time or a town forecast at the selected hour. ' +
    MR_SATELLITE.en +
    ' Cloud imagery is on the separate Meteosat timeline.',
);
el('missing').textContent = t('Bez radarskog podatka', 'No radar data');
el('changes').textContent = t(
  'Rašo Weather · reprojekcija, izrez i bojenje',
  'Rašo Weather · reprojected, cropped and colorized',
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

document.querySelectorAll('a').forEach((a) => {
  a.rel = 'noopener';
  a.target = '_blank';
});
document.addEventListener('visibilitychange', () => activity(document.hidden));
Object.assign(window, { radarActive: (active: boolean) => activity(!active) });
window.addEventListener('online', () => {
  retryMap(missingMap);
  if (period === 'recent' || period === 'history') void modelCatalog(true);
  void refresh(true);
});
window.setInterval(() => {
  if (!paused) {
    timeLabel();
    if (
      period === 'recent' &&
      !discovery &&
      frames.some((f) => product(f) === 'forecast' && f.at <= Date.now())
    ) {
      const previous = frames[selected];
      cancel();
      rebuild(previous);
      void load();
    }
    void modelCatalog();
    void refresh();
  }
}, 30000);
if (typeof ResizeObserver !== 'undefined')
  new ResizeObserver(() => map.invalidateSize()).observe(el('map'));
const retryMap = basemaps(
  map,
  MR_TILES,
  (missing) => {
    missingMap = missing;
    notice();
  },
  () => showInfo(false),
);
tabs();
void modelCatalog();
play(false);
void refresh();
