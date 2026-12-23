import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { File, Paths } from 'expo-file-system';

export interface RadarFrame {
  kind: 'observation';
  measuredAt: number;
  tiles: string;
  attribution: string;
}
// Future MapLibre adapters must supply a time for every frame. GIF file modification
// time is not a measurement, so GIFs never enter the timeline adapter.
export interface RadarLayers {
  frames(signal: AbortSignal): Promise<readonly RadarFrame[]>;
  setFrame(index: number): void;
  setOpacity(fraction: number): void;
  setPlaying(enabled: boolean): void;
  setLocation(point?: { latitude: number; longitude: number }): void;
  dispose(): void;
}
export interface ImageRecord {
  uri: string;
  loaded: number;
  modified?: number;
}
const web = Platform.OS === 'web';
const known = new Map<string, ImageRecord>();
const pending = new Map<string, Promise<ImageRecord>>();
const pathFor = (animated: boolean) => (animated ? 'anim_kompozit.gif' : 'kompozit-stat.png');
const key = (name: string) => 'radar:v1:' + name;
function restoreFile(filename: string) {
  if (!/^(anim_kompozit|kompozit-stat)-\d{10,16}\.(png|gif)$/.test(filename))
    throw Error('Invalid filename');
  return new File(Paths.cache, filename);
}
export async function saved(animated: boolean) {
  const name = pathFor(animated);
  if (known.has(name)) return known.get(name);
  if (web) return;
  try {
    const { filename, loaded, modified } = JSON.parse((await AsyncStorage.getItem(key(name))) || '{}');
    const f = restoreFile(filename);
    if (f.exists && Number.isFinite(loaded)) {
      const record = { uri: f.uri, loaded, modified };
      if (!known.has(name)) known.set(name, record);
      return known.get(name);
    }
  } catch {
    /* OS may evict cache */
  }
}
async function load(name: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch((web ? '/dhmz/' : 'https://vrijeme.hr/') + name, {
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!res.ok) throw Error('Radar ' + res.status);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const gif = name.endsWith('.gif');
    const mime = gif ? 'image/gif' : 'image/png';
    if (
      bytes.length < 1024 ||
      bytes.length > 8000000 ||
      !(gif ? [71, 73, 70, 56] : [137, 80, 78, 71]).every((v, i) => bytes[i] === v) ||
      (gif && bytes[bytes.length - 1] !== 59)
    )
      throw Error('Bad radar file');
    const loaded = Date.now(),
      modified = Date.parse(res.headers.get('last-modified') ?? '') || undefined;
    const previous = known.get(name);
    if (modified && previous?.modified && modified < previous.modified) throw Error('Older radar');
    if (modified && previous?.modified === modified) {
      const checked = { ...previous, loaded };
      known.set(name, checked);
      return checked;
    }
    let uri: string;
    if (web) {
      uri = URL.createObjectURL(new Blob([bytes], { type: mime }));
      if (previous) setTimeout(() => URL.revokeObjectURL(previous.uri), 10000);
    } else {
      const filename = name.replace('.', '-' + loaded + '.');
      const f = restoreFile(filename);
      f.create();
      f.write(bytes);
      uri = f.uri;
      try {
        await AsyncStorage.setItem(key(name), JSON.stringify({ filename, modified, loaded }));
        if (previous) {
          const old = restoreFile(previous.uri.split('/').pop()!);
          if (old.exists) old.delete();
        }
      } catch {
        /* full storage: retain an in-memory reference */
      }
    }
    const result = { uri, loaded, modified };
    known.set(name, result);
    return result;
  } finally {
    clearTimeout(timer);
  }
}
export function radar(animated: boolean, force: boolean) {
  const name = pathFor(animated),
    recent = known.get(name);
  if (!force && recent && Date.now() - recent.loaded < 295000) return Promise.resolve(recent);
  if (!pending.has(name))
    pending.set(
      name,
      load(name).finally(() => pending.delete(name)),
    );
  return pending.get(name)!;
}
