import { minute } from './opera';

export const hour = 60 * minute;
const service = 'https://maps.dwd.de/geoserver/';
const layers = {
  forecast: 'Icon-eu_reg00625_fd_sl_TOTPREC01H',
  satellite: 'Satellite_meteosat_1km_euat_rgb_day_hrv_and_night_ir108_3h',
};
type Kind = keyof typeof layers;
export type WmsFrame = { kind: Kind; at: number; run?: number };
const format = (at: number) => new Date(at).toISOString();
const hourUTC = (s: string) => {
  const ms = Date.parse(s);
  if (!Number.isFinite(ms) || ms % hour || format(ms) !== s) throw Error('Invalid WMS time');
  return ms;
};

// This endpoint describes exactly one WMS layer. Do not extrapolate its range or mix runs.
export function parseCapabilities(xml: string, kind: Kind, now: number): WmsFrame[] {
  if (
    xml.length > 200000 ||
    !xml.includes('<Name>' + layers[kind] + '</Name>') ||
    !xml.includes('CRS="EPSG:3857"') ||
    !xml.includes('</WMS_Capabilities>')
  )
    throw Error('WMS layer');
  const times = /<Dimension name="time"[^>]*>([^<]+)<\/Dimension>/.exec(xml);
  const [from, to, period, extra] = times?.[1].trim().split('/') ?? [];
  const first = hourUTC(from),
    last = hourUTC(to);
  if (extra !== undefined || last < first) throw Error('Invalid WMS range');
  const frames: WmsFrame[] = [];
  if (kind === 'satellite') {
    if (period !== 'PT3H' || first % (3 * hour) || last % (3 * hour)) throw Error('Satellite interval');
    for (
      let at = Math.min(last, Math.floor(now / (3 * hour)) * 3 * hour);
      at >= Math.max(first, now - 24 * hour);
      at -= 3 * hour
    )
      frames.unshift({ kind, at });
  } else {
    const ref = /<Dimension name="REFERENCE_TIME" default="([^"]+)"[^>]*>([^<]+)<\/Dimension>/.exec(xml);
    if (!ref || period !== 'PT1H' || !ref[2].trim().split(',').includes(ref[1])) throw Error('Unknown run');
    const run = hourUTC(ref[1]);
    if (run > now || run < now - 12 * hour || run % (6 * hour)) throw Error('Outdated run');
    for (
      let at = Math.max(first, Math.floor(now / hour) * hour + hour);
      at <= Math.min(last, run + 78 * hour, now + 72 * hour);
      at += hour
    )
      frames.push({ kind, at, run });
  }
  if (!frames.length) throw Error('Empty WMS catalog');
  return frames;
}
// One retry for transient server errors, within the caller's existing deadline.
async function fetchWms(url: string, signal: AbortSignal) {
  const options = { signal, credentials: 'omit', redirect: 'error' } as const;
  const response = await fetch(url, options);
  if (![502, 503, 504].includes(response.status) || response.headers.has('Retry-After')) return response;
  await new Promise((resolve) => setTimeout(resolve, 1100));
  if (signal.aborted) throw Error('Cancelled');
  return fetch(url, options);
}

export async function discover(kind: Kind, signal: AbortSignal) {
  const url = service + 'dwd/' + layers[kind] + '/wms?service=WMS&request=GetCapabilities&version=1.3.0';
  const res = await fetchWms(url, signal);
  if (!res.ok) throw Error('WMS catalog unavailable');
  return parseCapabilities(await res.text(), kind, Date.now());
}
export type Area = { bbox: number[]; width: number; height: number };
export function imageUrl(frame: WmsFrame, area: Area) {
  const { bbox, width, height } = area;
  if (
    !bbox.every(Number.isFinite) ||
    bbox.length !== 4 ||
    bbox[0] >= bbox[2] ||
    bbox[1] >= bbox[3] ||
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    width * height > 7200000
  )
    throw Error('Invalid viewport');
  return (
    service +
    'wms?service=WMS&request=GetMap&version=1.1.1&layers=dwd:' +
    layers[frame.kind] +
    '&styles=&format=image/png&transparent=true&srs=EPSG:3857&bbox=' +
    bbox.map((v) => v.toFixed(2)).join(',') +
    '&width=' +
    width +
    '&height=' +
    height +
    '&time=' +
    format(frame.at) +
    (frame.kind === 'forecast' ? '&DIM_REFERENCE_TIME=' + format(frame.run!) : '')
  );
}

// Lower bounds of the official ICON-EU TOTPREC01H LAWA legend (mm over the preceding hour).
// Merge only complete classes and use a contrasting palette for the relief map.
export const amounts = [0.1, 2, 5, 10, 15, 20, 30, 60];
export const swatches = [
  '#7be0ff',
  '#31b6ff',
  '#3169ff',
  '#04ce92',
  '#f2e638',
  '#ff8d35',
  '#fa3759',
  '#b644f5',
];
const classes = new Map([
  [0xc0c0c0, 0],
  [0xfefec0, 1],
  [0xfefe5b, 2],
  [0xcff200, 3],
  [0xa0d625, 4],
  [0x36c969, 5],
  [0x00d7d7, 5],
  [0x00a6dd, 6],
  [0x0000fe, 6],
  [0x9730c2, 7],
  [0xd926c7, 7],
  [0xfe0000, 7],
  [0xa00000, 7],
  [0x606060, 7],
]);
const palette = swatches.map((s) => parseInt(s.slice(1), 16));
export function colorize(data: Uint8ClampedArray) {
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const index = classes.get((data[i] << 16) | (data[i + 1] << 8) | data[i + 2]);
    if (index == null) throw Error('Unknown ICON legend');
    const rgb = palette[index];
    data[i] = rgb >> 16;
    data[i + 1] = (rgb >> 8) & 255;
    data[i + 2] = rgb & 255;
  }
}

// Only cache compressed PNGs. A unique URL pins product, run, time and the visible crop.
export class ImageCache {
  private cache = new Map<string, Blob>();
  async load(f: WmsFrame, area: Area, signal: AbortSignal) {
    const url = imageUrl(f, area);
    let blob = this.cache.get(url);
    if (!blob) {
      const response = await fetchWms(url, signal);
      if (!response.ok || !response.headers.get('content-type')?.startsWith('image/png'))
        throw Error('WMS error');
      blob = await response.blob();
    }
    if (blob.size > 6000000 || signal.aborted) throw Error('Invalid WMS image');
    const src = URL.createObjectURL(blob);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(Error('Not an image'));
        image.src = src;
      });
      if (signal.aborted || image.naturalWidth !== area.width || image.naturalHeight !== area.height)
        throw Error('Image size');
      const buffer = document.createElement('canvas');
      buffer.width = area.width;
      buffer.height = area.height;
      const ctx = buffer.getContext('2d')!;
      ctx.drawImage(image, 0, 0);
      const pixels = ctx.getImageData(0, 0, area.width, area.height);
      if (f.kind === 'forecast') colorize(pixels.data);
      this.cache.set(url, blob);
      let bytes = 0,
        count = 0;
      for (const [key, value] of Array.from(this.cache).reverse()) {
        bytes += value.size;
        if (++count > 40 || bytes > 6000000) this.cache.delete(key);
      }
      return pixels;
    } finally {
      URL.revokeObjectURL(src);
    }
  }
}
