import { colors, pixels, side } from './opera';

// EPSG method 9820, WGS84 ellipsoidal Lambert azimuthal equal area.
// The COG file has already been checked for this specific OPERA projection.
const rad = Math.PI / 180;
const f = 1 / 298.257223563,
  e2 = f * (2 - f),
  e = Math.sqrt(e2);
function q(s: number) {
  return (1 - e2) * (s / (1 - e2 * s * s) - Math.log((1 - e * s) / (1 + e * s)) / (2 * e));
}
const qp = q(1),
  phi0 = 55 * rad,
  s0 = Math.sin(phi0);
const b0 = q(s0) / qp,
  c0 = Math.sqrt(1 - b0 * b0);
const r = Math.sqrt(qp / 2),
  k = (6378137 * r) / 2000;
const d = Math.cos(phi0) / Math.sqrt(1 - e2 * s0 * s0) / (r * c0);

export function project(lon: number, lat: number) {
  const b = q(Math.sin(lat * rad)) / qp,
    c = Math.sqrt(1 - b * b),
    delta = (lon - 10) * rad;
  const scale = k * Math.sqrt(2 / (1 + b0 * b + c0 * c * Math.cos(delta)));
  return [975 + scale * d * c * Math.sin(delta), 1050 - (scale / d) * (c0 * b - b0 * c * Math.cos(delta))];
}

// Precompute once per viewport. Rows share latitude, columns share longitude.
// Store source block and pixel in one integer, so playback needs no reprojection.
export function viewport(left: number, top: number, zoom: number, width: number, height: number) {
  const world = 256 * Math.pow(2, zoom),
    step = (2 * Math.PI) / world;
  const sine = new Float64Array(width),
    cosine = new Float64Array(width);
  const lookup = new Int32Array(width * height);
  const used = new Uint8Array(20);
  for (let x = 0; x < width; x++) {
    const delta = (left + x + 0.5) * step - Math.PI - 10 * rad;
    sine[x] = Math.sin(delta);
    cosine[x] = Math.cos(delta);
  }
  for (let y = 0; y < height; y++) {
    const b = q(Math.tanh(Math.PI - (top + y + 0.5) * step)) / qp,
      c = Math.sqrt(1 - b * b);
    for (let x = 0; x < width; x++) {
      const u = c * cosine[x];
      const scale = k * Math.sqrt(2 / (1 + b0 * b + c0 * u));
      const i = Math.floor(975 + scale * d * c * sine[x]);
      const j = Math.floor(1050 - (scale / d) * (c0 * b - b0 * u));
      if (i < 0 || j < 0 || i >= 1900 || j >= 2200) {
        lookup[y * width + x] = -1;
        continue;
      }
      const id = (j >>> 9) * 4 + (i >>> 9);
      used[id] = 1;
      lookup[y * width + x] = id * pixels + (j % side) * side + (i % side);
    }
  }
  const visible = new Set<number>();
  used.forEach((value, i) => {
    if (value) visible.add(i);
  });
  return { lookup, visible, width, height };
}
export type Screen = ReturnType<typeof viewport>;
const palette = [0, ...colors.map((hex) => parseInt(hex.slice(1), 16))];
export function paint(screen: Screen, blocks: Map<number, Uint8Array>, out: ImageData) {
  const tiles = Array.from({ length: 20 }, (_, i) => blocks.get(i));
  const dest = out.data;
  for (let i = 0; i < screen.lookup.length; i++) {
    const key = screen.lookup[i];
    const value = key < 0 ? 255 : tiles[key >>> 18]![key & (pixels - 1)];
    const p = i * 4;
    if (value === 0) {
      dest[p + 3] = 0;
      continue;
    }
    if (value === 255) {
      dest[p] = 46;
      dest[p + 1] = 61;
      dest[p + 2] = 82;
      dest[p + 3] = ((i % screen.width) + Math.floor(i / screen.width)) % 10 < 2 ? 130 : 48;
    } else {
      const color = palette[value];
      dest[p] = color >> 16;
      dest[p + 1] = (color >> 8) & 255;
      dest[p + 2] = color & 255;
      dest[p + 3] = 255;
    }
  }
}
