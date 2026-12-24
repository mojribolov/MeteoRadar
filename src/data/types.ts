export type Language = 'hr' | 'en';

/** Epoch milliseconds, independent of the device timezone. */
export type Reading = { value: number; at: number; stale: boolean };

export interface Station {
  name: string;
  eu: boolean;
  lat?: number;
  lon?: number;
  at: number;
  stale: boolean;
  temp?: number;
  condition?: string;
  /** DHMZ station symbol suffix at the time of the observation. */
  night?: boolean;
  humidity?: number;
  pressure?: number;
  pressureAtStation?: boolean;
  /** m/s */
  wind?: number;
  direction?: string;
  /** 24-hour total in mm ending at the reported time. */
  rain?: Reading;
  uv?: Reading;
  sea?: Reading;
  snow?: Reading;
}

export interface Day {
  date: string;
  min: number;
  max: number;
  region: string;
  code?: number;
  condition?: string;
  /** Original DHMZ text in Croatian, available for some forecasts. */
  text?: string;
  stale: boolean;
}

export interface Warning {
  event: string;
  area: string;
  description: string;
  instruction?: string;
  onset: number;
  expires: number;
  severity: string;
  language: Language;
}

export interface Weather {
  stations: Station[];
  /** Filenames of requested feeds which could not be refreshed. */
  failed: string[];
  /** True while restoring from disk or when every network request failed. */
  cached: boolean;
  alertsStale: boolean;
  forecasts: Day[];
  alerts: Warning[];
}
