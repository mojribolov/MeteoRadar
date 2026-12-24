import React, { useEffect, useMemo, useState } from 'react';
import { BackHandler, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Maximize, Minimize } from 'lucide-react-native';
import { useMapForecast } from '../data/useHourly';
import type { Station } from '../data';
import template from '../radar/map.generated';
import { MapSurface } from './MapSurface';
import { RadarView } from './RadarView';
import { gold, marine, styles as s, T, useUI } from './theme';

const archive = (globalThis as typeof globalThis & { __MR_ARCHIVE__?: string }).__MR_ARCHIVE__;

export function RadarScreen({
  stations,
  station,
  back,
  full,
  expand,
}: {
  stations?: Station[];
  station?: Station;
  back: () => void;
  full: boolean;
  expand: (value: boolean) => void;
}) {
  const { hr, c, p } = useUI();
  const [gif, showGif] = useState(!!archive);
  const forecast = useMapForecast(gif ? undefined : stations);
  const payload = useMemo(
    () =>
      JSON.stringify({
        forecast,
        stations:
          stations
            ?.filter((v) => !v.eu && v.lat != null && v.lon != null && !v.stale)
            .map(({ name, lat, lon, at, temp, condition, night, direction, wind }) => ({
              name,
              lat,
              lon,
              at,
              temp,
              condition,
              night,
              direction,
              wind,
            })) ?? [],
      }).replace(/</g, '\\u003c'),
    [stations, forecast],
  );
  const lat = station?.lat,
    lon = station?.lon,
    name = station?.name;
  const html = useMemo(() => {
    const position =
      lat != null && lon != null && lat >= 30 && lat <= 75 && lon >= -43 && lon <= 61
        ? { lat, lon, name }
        : undefined;
    const args = JSON.stringify({ hr, station: position, unit: p.unit, speed: p.speed }).replace(
      /</g,
      '\\u003c',
    );
    return template.replace('__MR_OPTIONS__', () => args);
  }, [hr, lat, lon, name, p.unit, p.speed]);
  useEffect(() => {
    if (!full) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      expand(false);
      return true;
    });
    return () => sub.remove();
  }, [full, expand]);
  const Icon = full ? Minimize : Maximize;
  return (
    <View style={[s.flex, { backgroundColor: c.bg }]}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: marine }}>
        <View style={[s.between, { paddingHorizontal: 6, height: 54 }]}>
          <Pressable
            style={s.action}
            onPress={back}
            accessibilityRole="button"
            accessibilityLabel={hr ? 'Natrag' : 'Back'}
          >
            <ArrowLeft size={23} color="#fff" />
          </Pressable>
          {archive ? (
            <T color="white">DHMZ · {archive}</T>
          ) : (
            <View style={[s.row, { backgroundColor: '#00294366', borderRadius: 24, gap: 0, padding: 3 }]}>
              {[hr ? 'Karta' : 'Map', 'DHMZ GIF'].map((text, index) => {
                const active = gif === !!index;
                return (
                  <Pressable
                    onPress={() => showGif(!!index)}
                    key={text}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      s.center,
                      {
                        backgroundColor: active ? '#fff' : 'transparent',
                        borderRadius: 20,
                        paddingHorizontal: 15,
                        minHeight: 34,
                      },
                    ]}
                  >
                    <T bold size={14} color={active ? marine : '#fff'}>
                      {text}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          )}
          <Pressable
            style={s.action}
            onPress={() => expand(!full)}
            accessibilityRole="button"
            accessibilityLabel={
              full
                ? hr
                  ? 'Vrati navigaciju'
                  : 'Show navigation'
                : hr
                  ? 'Sakrij navigaciju'
                  : 'Hide navigation'
            }
          >
            <Icon size={21} color={gold} />
          </Pressable>
        </View>
      </SafeAreaView>
      {gif ? (
        <ScrollView style={s.flex}>
          <View style={{ maxWidth: 756, width: '100%', alignSelf: 'center', padding: 10 }}>
            <RadarView />
          </View>
        </ScrollView>
      ) : (
        <MapSurface payload={payload} html={html} title={hr ? 'Interaktivni radar' : 'Interactive radar'} />
      )}
    </View>
  );
}
