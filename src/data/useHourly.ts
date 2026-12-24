import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { emptyHourly, forecastPlace, hourlyClient, type Hourly } from './hourly';
import type { Station } from './types';

export type { Hour, Hourly } from './hourly';

const client = hourlyClient(AsyncStorage, Platform.OS === 'web');

export function useHourly(station: Station, force: number): Hourly {
  const place = forecastPlace(station);
  const last = useRef(force);
  const [result, setResult] = useState<{ key?: string; data: Hourly }>();
  useEffect(() => {
    const manual = last.current !== force;
    last.current = force;
    if (!place) return;
    let live = true;
    const update = (data: Hourly) => {
      if (live) setResult({ key: place, data });
    };
    const refresh = (force = false, initial = false) => {
      if (AppState.currentState === 'background') return;
      void client.load(place, force, initial ? update : undefined).then(update);
    };
    refresh(manual, true);
    const timer = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [place, force]);
  if (!place) return emptyHourly;
  if (result?.key === place) return result.data;
  return client.view(place, true);
}
