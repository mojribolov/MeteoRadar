import { Inflate } from 'pako';

const catalog =
  'https://api.meteogate.eu/eu-eumetnet-weather-radar/collections/observations/locations/0-20010-0-OPERA';
const file =
  /^https:\/\/s3\.r1\.cloud\.eumetsat\.int\/openradar-24h\/(\d{4})\/(\d{2})\/(\d{2})\/OPERA\/COMP\/OPERA@(\d{8})T(\d{4})@0@RATE\.tiff$/;
export type Observation = { at: number; url: string; size: number };
export const stamp = (at: number) => new Date(at).toISOString().slice(0, 16).replace(/[-:]/g, '');
export const minute = 60000;

export function parseIndex(raw: unknown, now: number, archive = false): Observation[] {
  const index = raw as {
    links?: { type: string; href: string; length: number; rel: string }[];
    domain?: { axes?: { t?: { values?: string[] } } };
  };
  const times = index?.domain?.axes?.t?.values;
  if (!Array.isArray(index?.links) || !Array.isArray(times)) throw Error('Missing OPERA timeline');
  const published = new Set(times.map((time) => Date.parse(time)));
  const frames = new Map<number, Observation>();
  for (const link of index.links) {
    if (
      link?.rel !== 'items' ||
      !link.type?.startsWith('image/tiff') ||
      !Number.isInteger(link.length) ||
      link.length < 8192 ||
      link.length > 20000000
    )
      continue;
    const match = file.exec(link.href);
    if (!match) continue;
    const [, year, month, day, date, hm] = match;
    if (year + month + day !== date) continue;
    const at = Date.parse(
      year + '-' + month + '-' + day + 'T' + hm.slice(0, 2) + ':' + hm.slice(2) + ':00Z',
    );
    if (
      !published.has(at) ||
      at > now ||
      at < now - (archive ? 1440 : 180) * minute ||
      stamp(at) !== date + 'T' + hm
    )
      continue;
    frames.set(at, { at, url: link.href, size: link.length });
  }
  if (!frames.size) throw Error('No recent frames');
  return Array.from(frames.values())
    .sort((a, b) => a.at - b.at)
    .slice(archive ? -97 : -9);
}

export async function observations(signal: AbortSignal, now = Date.now(), archive = false) {
  const utc = (time: number) => new Date(time).toISOString().slice(0, 16) + 'Z';
  const date = utc(now - (archive ? 1440 : 165) * minute) + '/' + utc(now);
  const res = await fetch(
    catalog + '?datetime=' + encodeURIComponent(date) + '&standard_name=RATE&f=CoverageJSON&format=GeoTIFF',
    { signal, credentials: 'omit', redirect: 'error' },
  );
  if (!res.ok) throw Error('OPERA ' + res.status);
  return parseIndex(await res.json(), now, archive);
}

export const side = 512,
  pixels = side * side;
export type Block = { offset: number; length: number };
// Strict reader for the primary, little-endian 2-band OPERA COG only. Never
// guess at another product's projection, sample order, coding or timestamp.
export function directory(data: ArrayBuffer, frame: Observation): Block[] {
  const v = new DataView(data);
  const u16 = (i: number) => v.getUint16(i, true),
    u32 = (i: number) => v.getUint32(i, true);
  if (u32(0) !== 0x002a4949) throw Error('Not a LE TIFF');
  const ifd = u32(4),
    count = u16(ifd);
  if (count > 120) throw Error('Invalid IFD');
  const entries = new Map<number, number>();
  for (let i = 0; i < count; i++) {
    const offset = ifd + 2 + i * 12;
    entries.set(u16(offset), offset);
  }
  function values(tag: number, type: number, n?: number) {
    const entry = entries.get(tag);
    if (!entry || u16(entry + 2) !== type) throw Error('TIFF tag ' + tag);
    const length = u32(entry + 4);
    const width = type === 2 ? 1 : type === 3 ? 2 : type === 4 ? 4 : 8;
    if ((n !== undefined && n !== length) || length > 8192) throw Error('TIFF tag size');
    const start = width * length <= 4 ? entry + 8 : u32(entry + 8);
    return Array.from({ length }, (_, i) => {
      const p = start + i * width;
      return type === 2 ? v.getUint8(p) : type === 3 ? u16(p) : type === 4 ? u32(p) : v.getFloat64(p, true);
    });
  }
  function check(tag: number, type: number, expected: number[]) {
    const vals = values(tag, type, expected.length);
    if (!vals.every((value, i) => Math.abs(value - expected[i]) < 0.001))
      throw Error('Unknown grid or encoding ' + tag);
  }
  for (const [tag, value] of [
    [256, 1900],
    [257, 2200],
    [259, 8],
    [277, 2],
    [284, 1],
    [317, 1],
    [322, side],
    [323, side],
  ])
    check(tag, 3, [value]);
  check(258, 3, [32, 32]);
  check(339, 3, [3, 3]);
  check(33550, 12, [2000, 2000, 0]);
  check(33922, 12, [0, 0, 0, 0, 0, 0]);
  check(34736, 12, [55, 10, 1950000, -2100000, 298.257223563, 6378137, 0]);
  const keys = values(34735, 3);
  if (!keys.some((key, i) => i % 4 === 0 && key === 3075 && keys[i + 3] === 10)) throw Error('Not LAEA');
  const info = new TextDecoder().decode(Uint8Array.from(values(42112, 2)));
  const time = stamp(frame.at);
  if (
    !info.includes('<Item name="date">' + time.slice(0, 8) + '</Item>') ||
    !info.includes('<Item name="time">' + time.slice(9) + '00</Item>') ||
    !info.includes('name="DESCRIPTION" sample="0" role="description">RATE</Item>') ||
    !info.includes('name="undetect" sample="0">nan</Item>') ||
    Number(String.fromCharCode(...values(42113, 2)).replace(/\0/g, '')) !== -9999000
  )
    throw Error('Unexpected OPERA metadata');
  const lengths = values(325, 4, 20);
  return values(324, 4, 20).map((offset, i) => {
    const length = lengths[i];
    if (offset < ifd || length < 6 || length > pixels * 9 || offset + length > frame.size)
      throw Error('Invalid tile');
    return { offset, length };
  });
}

// Values in mm/h. Index 0 = below detection, 255 = unavailable coverage.
export const thresholds = [0.01, 0.5, 1, 2, 5, 10, 20, 50];
export const colors = [
  '#56d9ff',
  '#04a5fa',
  '#1554de',
  '#09b275',
  '#d6e628',
  '#ff941b',
  '#ec2347',
  '#9c20d5',
];
export function intensity(rate: number) {
  if (Number.isNaN(rate)) return 0;
  if (rate < 0 || !Number.isFinite(rate)) return 255;
  for (let i = thresholds.length - 1; i >= 0; i--) if (rate >= Math.fround(thresholds[i])) return i + 1;
  return 0;
}
export function decode(buffer: ArrayBuffer): Uint8Array {
  // A verified zlib stream must contain exactly two Float32 bands per pixel.
  const raw = new Uint8Array(pixels * 8);
  const decoder = new Inflate({ windowBits: 15, chunkSize: 65536 });
  let written = 0,
    complete = false;
  decoder.onData = (chunk) => {
    if (!(chunk instanceof Uint8Array) || written + chunk.length > raw.length)
      throw Error('Invalid tile size');
    raw.set(chunk, written);
    written += chunk.length;
  };
  decoder.onEnd = (status) => {
    complete = status === 0;
  };
  decoder.push(new Uint8Array(buffer), true);
  if (!complete || written !== raw.length) throw Error('Invalid OPERA tile');
  const view = new DataView(raw.buffer, raw.byteOffset, raw.length),
    result = new Uint8Array(pixels);
  for (let i = 0; i < pixels; i++) result[i] = intensity(view.getFloat32(8 * i, true));
  return result;
}
async function range(frame: Observation, block: Block, signal: AbortSignal) {
  const end = block.offset + block.length - 1;
  const r = await fetch(frame.url, {
    signal,
    headers: { Range: 'bytes=' + block.offset + '-' + end },
    credentials: 'omit',
    redirect: 'error',
  });
  if (r.status !== 206) throw Error('HTTP Range ' + r.status);
  const bytes = await r.arrayBuffer();
  if (bytes.byteLength !== block.length) throw Error('Truncated tile');
  return bytes;
}

export class RadarCache {
  private readonly headers = new Map<string, Block[]>();
  private readonly blocks = new Map<string, Map<number, Uint8Array>>();
  keep(frames: Observation[]) {
    const urls = new Set(frames.map((f) => f.url));
    for (const key of this.headers.keys())
      if (!urls.has(key)) {
        this.blocks.delete(key);
        this.headers.delete(key);
      }
  }
  async load(frame: Observation, visible: Set<number>, signal: AbortSignal) {
    let dir = this.headers.get(frame.url);
    if (!dir) {
      dir = directory(await range(frame, { offset: 0, length: 8192 }, signal), frame);
      this.headers.set(frame.url, dir);
    }
    const blocks = this.blocks.get(frame.url) ?? new Map<number, Uint8Array>();
    this.blocks.delete(frame.url);
    this.blocks.set(frame.url, blocks);
    // Keep an LRU window even when playing a 24-hour archive across Europe.
    let budget = 80;
    for (const [url, items] of Array.from(this.blocks).reverse()) {
      budget -= url === frame.url ? 20 : items.size;
      if (budget < 0) this.blocks.delete(url);
    }
    const missing = Array.from(visible).filter((id) => !blocks.has(id));
    const worker = async () => {
      while (missing.length) {
        const id = missing.shift()!;
        const bytes = await range(frame, dir[id], signal);
        if (signal.aborted) throw Error('Cancelled');
        blocks.set(id, decode(bytes));
      }
    };
    await Promise.all(Array.from({ length: Math.min(3, missing.length) }, worker));
    return blocks;
  }
}
