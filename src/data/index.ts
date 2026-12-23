import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { weatherClient } from './cache';

export type { Station, Reading, Day, Weather, Warning, Language } from './types';
export { nearestStation, forecastFor, warningsFor } from './select';
export { zagrebDate } from './time';
export { sources } from './xml';
export { forecastCondition } from './conditions';

export const { loadWeather, cachedWeather } = weatherClient(AsyncStorage, Platform.OS === 'web');
