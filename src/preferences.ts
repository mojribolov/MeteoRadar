import type { Language, Station } from './data/types';
export type Tab = 'weather' | 'radar' | 'locations' | 'settings';
export type Preferences = {
  lang: Language;
  theme: 'auto' | 'light' | 'dark';
  unit: '°C' | '°F';
  speed: 'm/s' | 'km/h';
  selected: string;
  favourites: string[];
  gps: boolean;
  locationDecided: boolean;
  immersive: boolean;
};
export const initial: Preferences = {
  lang: 'hr',
  theme: 'auto',
  unit: '°C',
  speed: 'km/h',
  selected: 'Zagreb-Maksimir',
  favourites: [],
  gps: false,
  locationDecided: false,
  immersive: false,
};
export function getPrefs(raw: string | null): Preferences {
  const p = JSON.parse(raw || '{}') ?? {};
  return {
    lang: p.lang === 'en' ? 'en' : 'hr',
    theme: ['dark', 'light'].includes(p.theme) ? p.theme : 'auto',
    unit: p.unit === '°F' ? '°F' : '°C',
    speed: p.speed === 'm/s' ? 'm/s' : 'km/h',
    selected: typeof p.selected === 'string' ? p.selected : initial.selected,
    gps: p.gps === true,
    locationDecided: p.locationDecided === true || p.gps === true ||
      (p.locationDecided == null && typeof p.selected === 'string'),
    immersive: p.immersive === true,
    favourites: Array.isArray(p.favourites)
      ? p.favourites.filter((k: unknown) => typeof k === 'string')
      : [],
  };
}
export function stationKey(s: Station) {
  return (s.eu ? 'eu/' : '') + s.name;
}
export function deepLink(url: string) {
  const m = /^rasoweather:\/\/(weather|radar)\/?(?:\?station=([^&#]{1,500}))?$/.exec(url);
  if (!m) return;
  try {
    return {
      tab: m[1] as Tab,
      station: m[2] ? decodeURIComponent(m[2].replace(/\+/g, ' ')) : undefined,
    };
  } catch {
    return;
  }
}
export function num(x: number | undefined, lang: Language, precision = 1) {
  if (x == null || !Number.isFinite(x)) return '–';
  const rounded = String(Number(x.toFixed(precision)));
  return lang === 'hr' ? rounded.replace('.', ',') : rounded;
}
export function temp(x: number | undefined, p: Preferences, precision = 0) {
  if (x == null) return '–';
  return num(p.unit === '°F' ? x * 1.8 + 32 : x, p.lang, precision) + '°';
}
export const wind = (ms: number | undefined, p: Preferences) =>
  num(ms == null ? undefined : ms * (p.speed === 'km/h' ? 3.6 : 1), p.lang);
export function formatTime(at: number, date = true) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Zagreb',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(at));
  const get = (k: string) => parts.find((p) => p.type === k)?.value;
  return (date ? get('day') + '.' + get('month') + '. ' : '') + get('hour') + ':' + get('minute');
}
export const searchKey = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
const conditions: Record<string, string> = {
  vedro: 'Clear',
  'pretežno vedro': 'Mostly clear',
  'malo oblačno': 'A few clouds',
  'djelomice oblačno': 'Partly cloudy',
  'umjereno oblačno': 'Partly cloudy',
  'pretežno oblačno': 'Mostly cloudy',
  'potpuno oblačno': 'Overcast',
  oblačno: 'Cloudy',
  'slaba kiša': 'Light rain',
  kiša: 'Rain',
  'umjerena kiša': 'Moderate rain',
  'jaka kiša': 'Heavy rain',
  pljusak: 'Showers',
  'slaba rosulja': 'Light drizzle',
  'umjerena rosulja': 'Moderate drizzle',
  'slaba rosulja i kiša': 'Light drizzle and rain',
  magla: 'Fog',
  'magla uz vidljivo nebo': 'Fog, sky visible',
  'magla u okolici': 'Fog nearby',
  sumaglica: 'Mist',
  'magla, smrzava se': 'Freezing fog',
  'magla,smrzava se': 'Freezing fog',
  'mjestimična magla': 'Patchy fog',
  'slab snijeg': 'Light snow',
  snijeg: 'Snow',
  'umjeren snijeg': 'Moderate snow',
  'jak snijeg': 'Heavy snow',
  grmljavina: 'Thunder',
  'grmljavina s kišom': 'Thunderstorm',
  susnježica: 'Sleet',
  lahor: 'Light air',
  povjetarac: 'Light breeze',
  'slab vjetar': 'Gentle breeze',
  'umjeren vjetar': 'Moderate breeze',
  tiho: 'Calm',
};
export function condition(s: string | undefined, lang: Language) {
  if (!s || s === '-') return lang === 'hr' ? 'Bez opisa vremena' : 'No weather description';
  if (lang === 'en') return conditions[s.toLowerCase()] ?? s + ' (HR)';
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function sky(s = '') {
  if (/grmlj|nevrijeme|oluj/.test(s)) return 'storm';
  if (/snijeg|snjež|snjeg/.test(s)) return 'snow';
  if (/kiš|rosulj|pljus/.test(s)) return 'rain';
  if (/magl/.test(s)) return 'fog';
  if (/oblač/.test(s)) return 'cloud';
  if (/vedro|sunčan/.test(s)) return 'sun';
  return 'neutral';
}
