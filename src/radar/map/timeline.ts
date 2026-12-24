import { zagrebDate } from '../../data/time';
import { type Observation, minute } from './opera';
import { type WmsFrame, hour } from './dwd';
export type Frame = Observation | WmsFrame;
export const product = (f?: Frame) => (f && 'kind' in f ? f.kind : 'radar');
export type Period = 'recent' | 'history' | 'satellite' | string;
export function buildFrames(
  period: Period,
  step: 15 | 30,
  scans: Observation[],
  prediction: WmsFrame[],
  satellites: WmsFrame[],
  now: number,
): Frame[] {
  if (period === 'satellite') return satellites.filter((f) => f.at <= now && f.at >= now - 24 * hour);
  const ahead = prediction.filter((f) => f.at > now && f.run != null && now - f.run <= 12 * hour);
  if (period !== 'recent' && period !== 'history') return ahead.filter((f) => zagrebDate(f.at) === period);
  const latest = scans[scans.length - 1]?.at;
  const recent = scans.filter(
    (f) =>
      f.at >= now - 24 * hour &&
      (period === 'history' || f.at >= latest - 2 * hour) &&
      (step === 15 || (latest - f.at) % (30 * minute) === 0),
  );
  return period === 'history' ? recent : [...recent, ...ahead.filter((f) => f.at <= now + 2 * hour)];
}
export function periods(prediction: WmsFrame[], now: number, hr: boolean) {
  const days = Array.from(
    new Set(
      prediction
        .filter((f) => f.at > now && f.run != null && now - f.run <= 12 * hour)
        .map((f) => zagrebDate(f.at)),
    ),
  );
  const today = zagrebDate(now);
  const tomorrow = new Date(Date.parse(today) + 24 * hour).toISOString().slice(0, 10);
  return days.map((id) => ({
    id,
    title:
      id === today
        ? hr
          ? 'Danas'
          : 'Today'
        : id === tomorrow
          ? hr
            ? 'Sutra'
            : 'Tomorrow'
          : new Intl.DateTimeFormat(hr ? 'hr-HR' : 'en-GB', { weekday: 'short', timeZone: 'Europe/Zagreb' })
              .format(new Date(id + 'T12:00Z'))
              .replace('.', ''),
  }));
}
