import * as L from 'leaflet';
import type { Station } from '../../data/types';
import type { MapForecast } from '../../data/hourly';
import { forecastCondition } from '../../data/conditions';
import { sky } from '../../preferences';
import { hour } from './dwd';
export type MapConfig = {
  hr: boolean;
  station?: { lat: number; lon: number; name: string };
  unit: string;
  speed: string;
};
type Cities = { stations: Station[]; forecast?: MapForecast };
type Mode = 'weather' | 'rainOnly' | 'temperature' | 'wind';
const escapeText = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function symbol(desc = '', night?: boolean) {
  const kind = sky(desc.toLowerCase());
  const part = /malo obla|pretežno vedro|djelomi|umjereno obla|svijetla naobla/i.test(desc);
  if (kind === 'neutral' && !part) return '';
  let drawing = '';
  if (part || kind === 'sun') {
    drawing = night
      ? '<path fill="#ffe071" d="M12 3a13 13 0 1 1-4 23A14 14 0 0 0 12 3Z"/>'
      : '<g class="rays" stroke="#ffd03e" stroke-linecap="round" stroke-width="2.5"><circle cx="17" cy="15" r="8" fill="#ffce27"/><path d="M17 1v2m0 24v2M3 15h2m24 0h2M7 5l1.5 1.5m17 17L27 25M7 25l1.5-1.5m17-17L27 5"/></g>';
  }
  if (kind === 'fog')
    drawing +=
      '<path stroke="#e8faff" stroke-width="3" stroke-linecap="round" d="M3 11h20M10 17h21M3 23h21"/>';
  else if (part || kind !== 'sun') {
    drawing +=
      '<path class="cloud" fill="#e1f4ff" d="M8 23a6 6 0 1 1 1-12 8.5 8.5 0 0 1 16.4 1A5.5 5.5 0 0 1 26 23Z"/>';
    if (kind === 'rain')
      drawing +=
        '<path class="drops" stroke="#4ac9ff" stroke-width="3" stroke-linecap="round" d="M10 25l-2 4m9-4-2 5m9-5-2 4"/>';
    if (kind === 'storm') drawing += '<path fill="#ffe15e" d="M17 17h6l-5 6h4l-10 9 3-7h-4Z"/>';
    if (kind === 'snow')
      drawing +=
        '<path class="drops" stroke="white" stroke-width="4" stroke-linecap="round" d="M9 27h0m8 2h0m8-2h0"/>';
  }
  return '<svg viewBox="0 0 34 34">' + drawing + '</svg>';
}
export function cities(map: L.Map, config: MapConfig, when: (at: number) => string) {
  const { station, unit, speed } = config;
  const group = L.layerGroup().addTo(map);
  let data: Cities = { stations: [] };
  const modeButtons = ['weather', 'rainOnly', 'temperature', 'wind'] as const;
  let mode: Mode = 'weather';
  let last: { at: number; forecast: boolean } | undefined;
  function refresh() {
    group.clearLayers();
    const selected = last;
    const predicted = selected?.forecast;
    const coords = (lat: number, lon: number) => lat.toFixed(5) + '/' + lon.toFixed(5);
    const main = station && coords(station.lat, station.lon);
    const forecast = data.forecast;
    const model = new Map(forecast?.places.map((p) => [coords(p.lat, p.lon), p]));
    const list = data.stations.filter((st) => st.lat != null && st.lon != null);
    if (station && !list.some((s) => s.name === station.name))
      list.push({ ...station, at: 0, eu: false, stale: true });
    const primary = (s: Station) =>
      s.name === station?.name
        ? 2
        : /^(Zagreb-Maksimir|Split-Marjan|Osijek|Pula|Rijeka|Zadar|Dubrovnik|Varaždin|Karlovac|Gospić|Šibenik)/.test(
              s.name,
            )
          ? 1
          : 0;
    list.sort((a, b) => primary(b) - primary(a));
    const used: L.Point[] = [];
    const { x: w, y: h } = map.getSize();
    const header = document.getElementById('sample')!;
    let sampleTime = 0;
    for (const s of list) {
      const key = coords(s.lat!, s.lon!);
      const home = key === main;
      const xy: L.LatLngTuple = [s.lat!, s.lon!];
      const pt = map.latLngToContainerPoint(xy);
      if (
        !home &&
        (pt.x < 34 ||
          pt.y < 26 ||
          pt.x > w - 34 ||
          pt.y > h - 35 ||
          (pt.x > w - 84 && pt.y < 434) ||
          (pt.x < 162 && pt.y < 118) ||
          used.some((p) => Math.abs(p.x - pt.x) < 95 && Math.abs(p.y - pt.y) < 62))
      )
        continue;
      used.push(pt);
      const place = model.get(key);
      const hourData =
        predicted && forecast && Date.now() - forecast.issued < 12 * hour
          ? place?.hours.find((v) => v.at === selected.at)
          : undefined;
      // Observations are snapshots. Never carry them into a forecast or earlier radar scan.
      const live =
        selected &&
        !predicted &&
        s.at <= selected.at &&
        selected.at - s.at < 2 * hour &&
        Date.now() - s.at < 2 * hour &&
        !s.stale;
      const value = hourData ?? (live ? s : undefined);
      const name = hourData ? place!.name : s.name;
      const desc = hourData ? forecastCondition(hourData.code) : live ? s.condition : undefined;
      const temp = value?.temp;
      const label = temp == null ? '' : Math.round(unit === '°F' ? temp * 1.8 + 32 : temp) + '°';
      let line = '';
      if (value && mode !== 'rainOnly') {
        if (mode === 'wind') {
          const i = cardinal.indexOf(value.direction ?? '');
          const arrow = i < 0 ? '' : '<i style="transform:rotate(' + i * 45 + 'deg)">↓</i>';
          line =
            arrow +
            (live && s.wind != null
              ? Math.round(speed === 'km/h' ? s.wind * 3.6 : s.wind) + ' ' + speed
              : escapeText(value.direction || ''));
        } else {
          line = (mode === 'weather' ? symbol(desc, value.night) : '') + label;
        }
        if (line) sampleTime = value.at;
      }
      if (mode === 'rainOnly' && !home && map.getZoom() >= 9) continue;
      const title = escapeText(name);
      const html =
        (line ? '<b>' + line + '</b>' : '') +
        '<span>' +
        title +
        '</span>' +
        (home ? '<i class="pin"></i>' : '');
      L.marker(xy, {
        interactive: false,
        keyboard: false,
        zIndexOffset: home ? 1000 : 0,
        icon: L.divIcon({
          className: 'place' + (home ? ' station' : ''),
          iconSize: [2, 2],
          iconAnchor: [1, 1],
          html: '<div>' + html + '</div>',
        }),
      }).addTo(group);
    }
    header.hidden = !sampleTime;
    header.textContent = 'DHMZ · ' + when(sampleTime) + (mode === 'wind' ? '' : ' · ' + unit);
  }
  for (const id of modeButtons) {
    const el = document.getElementById(id)!;
    el.onclick = () => {
      mode = id;
      for (const btn of modeButtons)
        document.getElementById(btn)!.setAttribute('aria-pressed', String(btn === mode));
      refresh();
    };
  }
  Object.assign(window, {
    radarPoints: (payload: string) => {
      data = JSON.parse(payload);
      refresh();
    },
  });
  map.on('moveend', refresh);
  refresh();
  return function update(at?: number, forecast = false) {
    last = at == null ? undefined : { at, forecast };
    refresh();
  };
}
