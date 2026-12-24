export const maxMapZoom = 13;
export const lastOutlineZoom = 9;
export type Basemap = 'satellite' | 'standard' | 'dark';

export function basemapChoice(value: string | null): Basemap {
  return value === 'standard' || value === 'dark' ? value : 'satellite';
}

export type Connection = { saveData?: boolean; effectiveType?: string };

export function tileGrid(
  provider: 'satellite' | 'streets' | 'outlines',
  pixelRatio: number,
  connection?: Connection,
) {
  const economical = connection?.saveData || /^(slow-)?2g$/.test(connection?.effectiveType ?? '');
  // Leaflet clamps the grid level BEFORE adding zoomOffset to the URL.
  // Never synthesize a second retina adjustment or request an unsupported level.
  const sourceMax = { satellite: 14, streets: 19, outlines: lastOutlineZoom }[provider];
  const zoomOffset = pixelRatio >= 1.5 && !economical && provider !== 'outlines' ? 1 : 0;
  const maxNativeZoom = sourceMax - zoomOffset;
  return {
    tileSize: 256 >> zoomOffset,
    zoomOffset,
    detectRetina: false,
    maxNativeZoom,
    maxZoom: Math.min(maxNativeZoom, maxMapZoom),
    updateWhenIdle: true,
    updateWhenZooming: false,
    keepBuffer: economical || provider === 'outlines' ? 0 : 1,
    noWrap: true,
  };
}
