import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  View,
  useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowUpRight, Maximize2, Minus, Plus, Radar, RefreshCw, X } from 'lucide-react-native';
import { Action, Card, Heading, T, styles as s, useUI } from './theme';
import { formatTime } from '../preferences';
import { radar, saved, ImageRecord } from '../radar/source';

const archive = (globalThis as typeof globalThis & { __MR_ARCHIVE__?: string }).__MR_ARCHIVE__;
function Zoom({ uri, width }: { uri: string; width: number }) {
  const { hr, c } = useUI();
  const [pose, set] = useState({ scale: 1, x: 0, y: 0 });
  const height = (width * 751) / 720;
  type Pose = typeof pose;
  const start = useRef<Pose>({ ...pose });
  const pinch = useRef(0);
  const clip = (v: number, limit: number) => Math.max(-limit, Math.min(v, limit));
  function change({ scale, x, y }: Pose) {
    scale = Math.min(5, Math.max(1, scale));
    set({ scale, x: clip(x, (width * (scale - 1)) / 2), y: clip(y, (height * (scale - 1)) / 2) });
  }
  const span = (points: { pageX: number; pageY: number }[]) =>
    points.length < 2
      ? 0
      : Math.hypot(points[0].pageX - points[1].pageX, points[0].pageY - points[1].pageY);
  const pan = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      start.current = pose;
      pinch.current = span(e.nativeEvent.touches);
    },
    onPanResponderMove: (e, g) => {
      const dist = span(e.nativeEvent.touches);
      if (dist && !pinch.current) {
        pinch.current = dist;
        start.current = pose;
      }
      if (!dist && pinch.current) {
        start.current = { ...pose, x: pose.x - g.dx, y: pose.y - g.dy };
        pinch.current = 0;
      }
      const { scale, x, y } = start.current;
      change({
        scale: dist && pinch.current ? (scale * dist) / pinch.current : scale,
        x: x + g.dx,
        y: y + g.dy,
      });
    },
  });
  return (
    <View style={[s.center, { gap: 12 }]}>
      <View
        {...pan.panHandlers}
        style={{
          width,
          height,
          overflow: 'hidden',
          borderRadius: 14,
          ...(Platform.OS === 'web' ? { touchAction: 'none' as const } : {}),
        }}
      >
        <Image
          source={{ uri }}
          cachePolicy="none"
          style={{
            width,
            height,
            transform: [{ translateX: pose.x }, { translateY: pose.y }, { scale: pose.scale }],
          }}
          contentFit="contain"
          autoplay
        />
      </View>
      <View style={s.row}>
        <Action
          label={hr ? 'Smanji' : 'Zoom out'}
          Icon={Minus}
          onPress={() => change({ ...pose, scale: pose.scale - 0.5 })}
        />
        <Pressable
          onPress={() => change({ scale: 1, x: 0, y: 0 })}
          style={[s.action, { width: 74, backgroundColor: c.card }]}
        >
          <T bold>{Math.round(pose.scale * 100)}%</T>
        </Pressable>
        <Action
          label={hr ? 'Povećaj' : 'Zoom in'}
          Icon={Plus}
          onPress={() => change({ ...pose, scale: pose.scale + 0.5 })}
        />
      </View>
    </View>
  );
}

export function RadarView({ open }: { open?: () => void }) {
  const { c, hr } = useUI();
  const { width, height } = useWindowDimensions();
  const animated = !open;
  const [image, setImage] = useState<ImageRecord>();
  const [failed, setFailed] = useState(false),
    [busy, setBusy] = useState(false);
  const [full, setFull] = useState(false);
  const [count, refresh] = useState(0);
  const [now, clock] = useState(Date.now);
  useEffect(() => {
    let live = true;
    async function update(force = false) {
      if (AppState.currentState === 'background') return;
      setBusy(true);
      clock(Date.now());
      const old = await saved(animated);
      if (live && old) setImage(old);
      try {
        const data = await radar(animated, force);
        if (live) {
          setImage(data);
          setFailed(false);
        }
      } catch {
        if (live) setFailed(true);
      } finally {
        if (live) setBusy(false);
      }
    }
    void update(count > 0);
    if (archive)
      return () => {
        live = false;
      };
    const timer = setInterval(() => void update(), 300000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void update();
    });
    return () => {
      live = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [animated, count]);
  const stale = !!image && (now - (image.modified ?? image.loaded) > 20 * 60000 || failed);
  const title = hr ? 'Radar oborina · HR' : 'Precipitation radar · HR';
  const stamp = image
    ? (image.modified ? (hr ? 'Datoteka' : 'File') : hr ? 'Preuzeto' : 'Fetched') +
      ' ' +
      formatTime(image.modified ?? image.loaded)
    : '';
  const label = hr ? 'Otvori radar' : 'Open radar';
  const fullW = Math.max(128, Math.min(width - 24, ((height - 204) * 720) / 751));
  return (
    <Card style={{ alignSelf: 'center', width: '100%', maxWidth: 720 }}>
      <Heading
        Icon={Radar}
        side={
          open ? (
            <Action Icon={ArrowUpRight} plain label={label} onPress={open} />
          ) : archive ? null : (
            <Action
              Icon={RefreshCw}
              plain
              label={hr ? 'Osvježi radar' : 'Refresh radar'}
              disabled={busy}
              onPress={() => refresh((i) => i + 1)}
            />
          )
        }
      >
        {title}
      </Heading>
      {image ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={open ? label : hr ? 'Radar preko cijelog zaslona' : 'Full screen radar'}
          onPress={open ?? (() => setFull(true))}
          style={[
            s.center,
            {
              backgroundColor: c.raised,
              borderRadius: 14,
              overflow: 'hidden',
              height: open ? 176 : undefined,
            },
          ]}
        >
          {!full && (
            <Image
              source={{ uri: image.uri }}
              contentFit="contain"
              cachePolicy="none"
              autoplay={animated}
              style={open ? { width: '100%', height: 176 } : { width: '100%', aspectRatio: 720 / 751 }}
              onError={() => setFailed(true)}
            />
          )}
          {animated && (
            <View
              style={{
                position: 'absolute',
                top: 8,
                right: 8,
                backgroundColor: '#221e35cd',
                borderRadius: 30,
                padding: 9,
              }}
            >
              <Maximize2 size={18} color="#fff" />
            </View>
          )}
        </Pressable>
      ) : busy ? (
        <ActivityIndicator color={c.purple} style={{ height: 122 }} />
      ) : (
        <Pressable style={s.tap} onPress={() => refresh((i) => i + 1)}>
          <T color={c.accent}>
            {hr ? 'Radar nije dostupan. Pokušaj ponovno.' : 'Radar unavailable. Tap to retry.'}
          </T>
        </Pressable>
      )}
      {stale && (
        <T bold color={c.accent}>
          {hr
            ? 'Zadnja spremljena snimka može biti zastarjela.'
            : 'Last saved image may be out of date.'}
        </T>
      )}
      <View style={s.between}>
        <T size={12} color={c.muted}>
          Izvor: DHMZ
        </T>
        <T size={12} color={c.muted}>
          {stamp}
        </T>
      </View>
      {animated && (
        <T regular color={c.muted}>
          {hr
            ? 'Snimke prikazuju izmjerene oborine. Vrijeme mjerenja piše na slici.'
            : 'Observed precipitation. Each frame shows its measurement time.'}
          {!archive && (hr ? ' Osvježavanje svakih 5 minuta.' : ' Refreshes every 5 minutes.')}
        </T>
      )}
      {full && image && (
        <Modal
          visible
          onRequestClose={() => setFull(false)}
          statusBarTranslucent
          navigationBarTranslucent
          supportedOrientations={['portrait', 'landscape']}
        >
          <SafeAreaView
            style={{ flex: 1, backgroundColor: c.bg, padding: 12, justifyContent: 'space-evenly' }}
          >
            <View style={s.between}>
              <T bold size={18}>
                {title}
              </T>
              <Action Icon={X} label={hr ? 'Zatvori' : 'Close'} onPress={() => setFull(false)} />
            </View>
            <Zoom uri={image.uri} width={fullW} />
            <T color={stale ? c.accent : c.muted} size={12} style={{ textAlign: 'center' }}>
              {archive ? (hr ? 'Arhiva · ' : 'Archive · ') : ''}Izvor: DHMZ · {stamp}
              {stale ? (hr ? ' · Zastarjelo' : ' · Stale') : ''}
            </T>
          </SafeAreaView>
        </Modal>
      )}
    </Card>
  );
}
