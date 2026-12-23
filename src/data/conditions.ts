import type { Language } from './types';

// Short display labels derived from DHMZ's public weather-symbol key (see docs/SOURCES.md).
const labels: Array<[number[], string, string]> = [
  [[1], 'Vedro', 'Clear'],
  [[2], 'Pretežno vedro', 'Mostly clear'],
  [[3], 'Umjereno oblačno', 'Partly cloudy'],
  [[4], 'Pretežno oblačno', 'Mostly cloudy'],
  [[5], 'Svijetla naoblaka', 'Bright overcast'],
  [[6], 'Oblačno', 'Overcast'],
  [[7, 11], 'Magla i oblaci', 'Fog and clouds'],
  [[8], 'Magla uz vedro nebo', 'Fog with clear skies'],
  [[9], 'Magla uz malo oblaka', 'Fog and some clouds'],
  [[10], 'Magla', 'Fog'],
  [[12, 26], 'Malo kiše', 'Light rain'],
  [[13, 27], 'Kiša', 'Rain'],
  [[14, 28], 'Obilnija kiša', 'Heavier rain'],
  [[15, 29], 'Moguća grmljavina', 'Thunder possible'],
  [[16, 17, 18, 30, 31, 32], 'Kiša, moguća grmljavina', 'Rain, possible thunder'],
  [[19, 20, 21, 33, 34, 35], 'Kiša i snijeg', 'Rain and snow'],
  [[22, 36], 'Malo snijega', 'Light snow'],
  [[23, 37], 'Snijeg', 'Snow'],
  [[24, 38], 'Obilniji snijeg', 'Heavier snow'],
  [[25], 'Snijeg, moguća grmljavina', 'Snow, possible thunder'],
  [[39], 'Magla i kiša', 'Fog and rain'],
  [[40], 'Magla i snijeg', 'Fog and snow'],
  [[41], 'Magla, moguć snijeg', 'Fog, possible snow'],
  [[42], 'Magla, moguća kiša', 'Fog, possible rain'],
];

export function forecastCondition(code?: number, lang: Language = 'hr') {
  if (code === undefined) return;
  return labels.find(([codes]) => codes.includes(code))?.[lang === 'hr' ? 1 : 2];
}
