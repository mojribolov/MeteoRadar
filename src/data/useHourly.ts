import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { emptyHourly, forecastPlace, hourlyClient, mapPlaces, type Hourly, type MapForecast } from './hourly';
import type { Station } from './types';

export type { Hour, Hourly, MapForecast } from './hourly';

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

// An observations refresh can replace the stations array without changing any
// map labels or coordinates. Only those fields should restart the map parser.
export function useMapForecast(stations?: Station[]): MapForecast | undefined {
  const key = JSON.stringify(mapPlaces(stations));
  const [result, setResult] = useState<{ key: string; data?: MapForecast }>();
  useEffect(() => {
    const places: ReturnType<typeof mapPlaces> = JSON.parse(key);
    if (!places.length) {
      setResult(undefined);
      return;
    }
    let previous: MapForecast | undefined;
    let lastHour: number | undefined;
    let running: AbortController | undefined;
    const refresh = async () => {
      if (running || AppState.currentState === 'background') return;
      const task = new AbortController();
      running = task;
      const hour = Math.floor(Date.now() / 3_600_000);
      const data = await client.loadMap(places, task.signal, lastHour === hour ? previous : undefined);
      if (task.signal.aborted) return;
      running = undefined;
      lastHour = hour;
      if (data !== previous) {
        previous = data;
        setResult({ key, data });
      }
    };
    const stop = () => {
      running?.abort();
      running = undefined;
    };
    void refresh();
    const timer = setInterval(refresh, 60_000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
      else stop();
    });
    return () => {
      stop();
      clearInterval(timer);
      sub.remove();
    };
  }, [key]);
  return result?.key === key ? result.data : undefined;
}
