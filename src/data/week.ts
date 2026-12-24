import { forecastCondition } from './conditions';
import { zagrebDate, zagrebHour } from './time';
import type { Day, Language } from './types';
import type { Hour, Hourly } from './hourly';

type Model = { samples: Hour[]; symbolAt?: number; issued: number; saved: boolean };
export type WeekDay =
  | (Day & { model?: Model })
  | {
      date: string;
      min?: undefined;
      max?: undefined;
      model?: undefined;
      stale?: undefined;
      region?: undefined;
      text?: undefined;
      condition?: undefined;
      code?: undefined;
    };

// Calendar slots are independent of device time zone. Missing days keep their position.
export function weekFor(regional: Day[], local: Hourly, lang: Language, today = zagrebDate()): WeekDay[] {
  const groups = new Map<string, Hour[]>();
  for (const sample of local.samples) {
    const date = zagrebDate(sample.at);
    const group = groups.get(date) ?? [];
    group.push(sample);
    groups.set(date, group);
  }
  return Array.from({ length: 7 }, (_, index): WeekDay => {
    const date = new Date(Date.parse(today) + index * 86400000).toISOString().slice(0, 10);
    const official = regional.find((d) => d.date === date);
    if (official && !official.stale) return official;
    const samples = groups.get(date) ?? [];
    const midday = samples.filter((h) => {
      const hour = zagrebHour(h.at);
      return hour >= 11 && hour <= 15;
    });
    if (
      !local.place ||
      !local.issued ||
      samples.length < 3 ||
      !midday.length ||
      !samples.some((h) => zagrebHour(h.at) < 10) ||
      (official && local.stale)
    ) {
      return official ?? { date };
    }
    const distance = (h: Hour) => Math.abs(zagrebHour(h.at) - 13);
    const symbol = midday.filter((h) => h.code && !h.night).sort((a, b) => distance(a) - distance(b))[0];
    const temps = samples.map((h) => h.temp);
    return {
      date,
      min: Math.min(...temps),
      max: Math.max(...temps),
      region: local.place,
      code: symbol?.code,
      condition: forecastCondition(symbol?.code, lang),
      stale: local.stale,
      model: { samples, symbolAt: symbol?.at, issued: local.issued, saved: local.failed },
    };
  });
}
