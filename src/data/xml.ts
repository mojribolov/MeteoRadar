import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { forecastDate, measurement } from './time';
import type { Day, Reading, Station, Warning } from './types';

const v = 'https://vrijeme.hr/';
const p = 'https://prognoza.hr/';
export const sources = {
  hr: [v + 'hrvatska_n.xml', 15],
  alerts: ['https://meteo.hr/upozorenja/cap_hr_today.xml', 10],
  today: [p + 'prognoza_danas.xml', 45],
  eu: [v + 'europa_n.xml', 30],
  tomorrow: [p + 'prognoza_sutra.xml', 60],
  outlook: [p + 'prognoza_izgledi.xml', 60],
  rain: [v + 'oborina.xml', 60],
  uv: [v + 'uvi.xml', 30],
  sea: [v + 'more_n.xml', 60],
  snow: [v + 'snijeg_n.xml', 60],
} as const;
export type Feed = keyof typeof sources;
export type FeedData = {
  stations?: Station[];
  readings?: Map<string, Reading>;
  forecasts?: Day[];
  alerts?: Warning[];
  sent?: number;
  issued?: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
  removeNSPrefix: true,
});

type Row = Record<string, unknown>;
function row(node: unknown): Row {
  if (!node || typeof node !== 'object' || Array.isArray(node)) throw Error('Missing XML element');
  return node as Row;
}
function list(value: unknown): unknown[] {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}
function str(raw: unknown) {
  const value = typeof raw === 'object' && raw ? row(raw)['#text'] : raw;
  return typeof value === 'string' ? value.trim() : '';
}
function number(raw: unknown, min: number, max: number) {
  const s = str(raw).replace(',', '.');
  if (!/^[+-]?\d+(?:\.\d+)?$/.test(s)) return;
  const n = Number(s);
  return min <= n && n <= max ? n : undefined;
}
function field(raw: unknown) {
  const value = str(raw);
  return value && value !== '-' ? value : undefined;
}

function observations(root: Row, eu: boolean): FeedData {
  const dt = row(root.DatumTermin);
  const at = measurement(str(dt.Datum), str(dt.Termin), eu);
  const stations: Station[] = [];
  for (const city of list(root.Grad).map(row)) {
    const name = field(city.GradIme)?.replace('NP Plitvi�ka jezera', 'NP Plitvička jezera');
    if (!name || !city.Podatci) continue;
    const d = row(city.Podatci);
    const symbol = /^(\d{1,2})(n?)$/.exec(str(d.VrijemeZnak));
    stations.push({
      name, eu, at, stale: false,
      lat: number(city.Lat, -90, 90), lon: number(city.Lon, -180, 180),
      temp: number(d.Temp, -95, 65),
      // A reported zero on an automatic site is suspect. Never substitute an estimate.
      humidity: number(d.Vlaga, city['@autom'] === '1' ? 1 : 0, 100),
      pressure: number(str(d.Tlak).replace(/\*$/, ''), 300, 1150),
      pressureAtStation: str(d.Tlak).endsWith('*'),
      wind: number(d.VjetarBrzina, 0, 150), direction: field(d.VjetarSmjer),
      condition: field(d.Vrijeme),
      night: symbol && +symbol[1] >= 1 && +symbol[1] <= 42 ? symbol[2] === 'n' : undefined,
    });
  }
  if (!stations.length) throw Error('No stations');
  return { stations };
}

function table(root: Row, uv: boolean): FeedData {
  const [header, ...rows] = list(root.Podatci).map(row);
  const hours = list(header.Termin).map(str);
  const readings = new Map<string, Reading>();
  if (!hours.length) throw Error('Missing observation hours');
  for (const record of rows) {
    const name = str(record.Postaja).replace(/\*$/, '').trim();
    if (!name) continue;
    // Keep empty columns in place to avoid moving a reading to the wrong hour.
    list(record.Termin).forEach((raw, i) => {
      const value = uv ? number(raw, 0, 45) : number(raw, -3, 45);
      if (value === undefined || !hours[i]) return;
      const at = measurement(str(root.Datum), hours[i]);
      if ((readings.get(name)?.at ?? 0) < at) readings.set(name, { at, value, stale: false });
    });
  }
  return { readings };
}

function totals(root: Row, snow: boolean): FeedData {
  const readings = new Map<string, Reading>();
  let at: number;
  if (snow) {
    const match = /(\d{1,2}\.\d{1,2}\.\d{4})\.?\s+u\s+(\d{1,2})\s*h/i.exec(str(root.naslov));
    if (!match) throw Error('Missing snow timestamp');
    at = measurement(match[1], match[2]);
  } else {
    const dt = row(root.datumtermin);
    at = measurement(str(dt.datum), str(dt.termin));
  }
  for (const item of list(root.grad).map(row)) {
    const name = str(item.ime);
    const value = number(snow ? item.snijeg : item.kolicina, 0, 5000);
    if (name && value !== undefined) readings.set(name, { value, at, stale: false });
  }
  return { readings };
}

function params(item: Row): Record<string, string> {
  return Object.fromEntries(list(item.param).map(row).map(r => [str(r['@name']), str(r['@value'])]));
}
function forecast(root: Row): FeedData {
  const section = row(root.section);
  const info = params(section);
  const forecasts: Day[] = [];
  for (const region of list(section.station).map(row)) {
    const values = params(region);
    const name = str(region['@name']).replace(/^hr\.izgledi:(More|Kopno)\d+$/, '$1');
    const min = number(values.Tmn, -80, 60), max = number(values.Tmx, -80, 60);
    if (!name || min === undefined || max === undefined || min > max) continue;
    forecasts.push({
      date: forecastDate(values.datum || info.datum), region: name,
      min, max, code: number(values.vrijeme, 0, 999), stale: false,
      text: name === 'Zagreb' ? info.zg_text : info.rh_text,
    });
  }
  if (!forecasts.length) throw Error('No valid forecasts');
  const issued = root.metadata && str(row(root.metadata).datatime);
  return { forecasts, issued: issued ? forecastDate(String(issued)) : undefined };
}

function capTime(value: unknown) {
  const iso = str(value).replace(' ', 'T');
  const time = Date.parse(iso);
  if (!/(Z|[+-]\d\d:\d\d)$/.test(iso) || !Number.isFinite(time)) throw Error('Invalid CAP date');
  return time;
}
function cap(root: Row): FeedData {
  if (root.status !== 'Actual' || root.scope !== 'Public') throw Error('Unofficial CAP record');
  const sent = capTime(root.sent);
  const alerts: Warning[] = [];
  if (root.msgType === 'Cancel') return { alerts, sent };
  if (!['Alert', 'Update'].includes(str(root.msgType))) throw Error('Unknown CAP message type');
  for (const info of list(root.info).map(row)) {
    const language = str(info.language).split('-')[0];
    if (language !== 'hr' && language !== 'en') continue;
    const onset = capTime(info.onset || info.effective || root.sent);
    const expires = capTime(info.expires);
    for (const area of list(info.area).map(row)) {
      if (!field(info.event) || !field(area.areaDesc) || expires <= onset) throw Error('Invalid CAP warning');
      alerts.push({
        event: str(info.event), area: str(area.areaDesc), language, onset, expires,
        severity: str(info.severity), description: str(info.description), instruction: field(info.instruction),
      });
    }
  }
  if (root.info && !alerts.length) throw Error('Missing usable CAP warnings');
  return { alerts, sent };
}

export function parseFeed(key: Feed, xml: string): FeedData {
  if (xml.length > 750_000 || /<!DOCTYPE|<!ENTITY/i.test(xml) || XMLValidator.validate(xml) !== true) {
    throw Error('Invalid DHMZ response');
  }
  const doc = row(parser.parse(xml));
  switch (key) {
    case 'hr': return observations(row(doc.Hrvatska), false);
    case 'eu': return observations(row(doc.Europa), true);
    case 'sea': return table(row(doc.Temperature_mora), false);
    case 'uv': return table(row(doc.UV_indeks), true);
    case 'rain': return totals(row(doc.dnevna_oborina), false);
    case 'snow': return totals(row(doc.visine_snijega), true);
    case 'alerts': return cap(row(doc.alert));
    default: return forecast(row(doc.VW));
  }
}
