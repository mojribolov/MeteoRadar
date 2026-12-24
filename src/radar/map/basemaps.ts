import * as L from 'leaflet';
import { Basemap, basemapChoice, Connection, lastOutlineZoom, tileGrid } from './tileGrid';

const preference = 'meteoradar.basemap.v1';
declare const MR_SATELLITE: typeof import('../satellite.json');
const boundaries =
  'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/Reference_Features/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.png';

export function basemaps(
  map: L.Map,
  streetUrl: string,
  report: (missing: boolean) => void,
  close: () => void,
) {
  const el = (id: string) => document.getElementById(id)!;
  const container = map.getContainer();
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  const grid = (type: Parameters<typeof tileGrid>[0]): L.TileLayerOptions => ({
    ...tileGrid(type, window.devicePixelRatio, connection),
    // Web pages send their real origin. Android identifies itself via its app user agent.
    referrerPolicy:
      location.hostname === 'meteoradar.invalid' || document.baseURI === 'https://meteoradar.invalid/'
        ? 'no-referrer'
        : 'strict-origin-when-cross-origin',
  });
  const satellite = L.tileLayer(MR_SATELLITE.tiles, { ...grid('satellite'), className: 'mosaic' });
  const streets = L.tileLayer(streetUrl, { ...grid('streets'), className: 'streets' });
  const outlines = L.tileLayer(boundaries, { ...grid('outlines'), className: 'outline', zIndex: 2 });
  function credit(id: string, label: string, url: string) {
    const link = el(id) as HTMLAnchorElement;
    link.textContent = label;
    link.href = url;
  }
  credit('satCredit', MR_SATELLITE.label, MR_SATELLITE.homepage);
  credit('satSource', MR_SATELLITE.attribution, MR_SATELLITE.sourceUrl);
  credit('satLicense', MR_SATELLITE.license, MR_SATELLITE.licenseUrl);
  const buttons = { satellite: el('terrain'), standard: el('roads'), dark: el('dark') };
  let choice: Basemap = 'satellite';
  try {
    choice = basemapChoice(localStorage.getItem(preference));
  } catch {
    // Embedded browsers can disable storage. Controls still work for this session.
  }
  let active: L.TileLayer | undefined;

  function credits() {
    const zoom = map.getZoom();
    container.dataset.zoom = String(zoom);
    const photo = active === satellite;
    el('satCredit').hidden = !photo;
    el('nasa').hidden = !photo || zoom > lastOutlineZoom;
    el('osm').hidden = photo && zoom > lastOutlineZoom;
  }
  map.on('zoomend', credits);

  function show(mode: Basemap) {
    const next = mode === 'satellite' ? satellite : streets;
    container.dataset.basemap = mode;
    for (const [key, button] of Object.entries(buttons)) {
      button.setAttribute('aria-pressed', String(key === mode));
    }
    el('mapFallback').hidden = mode === choice;
    // The light and dark styles use the very same visible images and HTTP cache.
    if (active !== next) {
      outlines.remove();
      active?.remove();
      active = next;
      report(false);
      active.addTo(map);
      if (active === satellite) outlines.addTo(map);
    }
    credits();
  }

  for (const layer of [satellite, streets]) {
    const errors = new Set<HTMLElement>();
    layer.on('tileerror', ({ tile }) => errors.add(tile));
    layer.on('tileunload', ({ tile }) => errors.delete(tile));
    layer.on('load', () => {
      if (active !== layer) return;
      if (layer === satellite && errors.size) {
        // Leaflet still reads the layer's map after dispatching 'load'.
        // Detach only after the current tile callback has returned.
        void Promise.resolve().then(() => {
          if (active === satellite && errors.size) show('standard');
        });
      } else report(errors.size > 0);
    });
  }

  for (const mode of Object.keys(buttons) as Basemap[]) {
    buttons[mode].onclick = () => {
      choice = mode;
      try {
        localStorage.setItem(preference, mode);
      } catch {
        // Keep only the in-memory choice.
      }
      show(mode);
      close();
    };
  }
  show(choice);
  return (missing: boolean) => {
    if (choice === 'satellite' && active !== satellite) show(choice);
    else if (missing) active?.redraw();
  };
}
