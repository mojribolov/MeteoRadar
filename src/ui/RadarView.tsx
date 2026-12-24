import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radar,
  RefreshCw,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { gold, marine, Panel, T, styles as s, useUI } from './theme';
import { formatTime } from '../preferences';
import { radar, saved, ImageRecord } from '../radar/source';
import { RadarImage } from './RadarImage';

const archive = (globalThis as typeof globalThis & { __MR_ARCHIVE__?: string }).__MR_ARCHIVE__;
const aspect = 720 / 751;

function Tool({
  Icon,
  label,
  caption,
  onPress,
  disabled,
}: {
  Icon: LucideIcon;
  label: string;
  caption?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const playback = Icon === Pause || Icon === Play;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.row,
        s.center,
        {
          minWidth: 44,
          minHeight: 44,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {playback ? (
        <View
          style={[
            s.center,
            { width: 32, height: 32, borderWidth: 1, borderRadius: 16, borderColor: '#ffffffd0' },
          ]}
        >
          <Icon color={gold} fill={gold} size={16} />
        </View>
      ) : (
        <Icon color="#fff" size={20} />
      )}
      {caption && (
        <T color="#fff" size={13}>
          {caption}
        </T>
      )}
    </Pressable>
  );
}

function Zoom({ children, playback }: { children: React.ReactNode; playback: React.ReactNode }) {
  const { hr } = useUI();
  const [area, setArea] = useState({ width: 0, height: 0 });
  const width = Math.min(area.width, area.height * aspect);
  const height = width / aspect;
  const [pose, set] = useState({ scale: 1, x: 0, y: 0 });
  type Pose = typeof pose;
  const start = useRef<Pose>({ ...pose });
  const pinch = useRef(0);
  const clip = (v: number, limit: number) => Math.max(-limit, Math.min(v, limit));
  function change({ scale, x, y }: Pose) {
    scale = Math.min(5, Math.max(1, scale));
    set({
      scale,
      x: clip(x, Math.max(0, (width * scale - area.width) / 2)),
      y: clip(y, Math.max(0, (height * scale - area.height) / 2)),
    });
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
    <>
      <View
        {...pan.panHandlers}
        style={[
          s.flex,
          s.center,
          { overflow: 'hidden', ...(Platform.OS === 'web' ? { touchAction: 'none' as const } : {}) },
        ]}
        onLayout={({ nativeEvent: { layout } }) => {
          if (area.width !== layout.width || area.height !== layout.height) {
            setArea({ width: layout.width, height: layout.height });
            set({ scale: 1, x: 0, y: 0 });
          }
        }}
      >
        {width > 0 && (
          <View
            style={{
              width,
              height,
              transform: [{ translateX: pose.x }, { translateY: pose.y }, { scale: pose.scale }],
            }}
          >
            {children}
          </View>
        )}
      </View>
      <View style={[s.between, { backgroundColor: marine, paddingHorizontal: 10, paddingVertical: 5 }]}>
        {playback}
        <View style={[s.row, { gap: 0, marginLeft: 'auto' }]}>
          <Tool
            Icon={Minus}
            label={hr ? 'Smanji' : 'Zoom out'}
            disabled={pose.scale <= 1}
            onPress={() => change({ ...pose, scale: pose.scale - 0.5 })}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hr ? 'Vrati na 100%' : 'Reset zoom'}
            onPress={() => change({ scale: 1, x: 0, y: 0 })}
            style={[s.center, { width: 62, height: 44 }]}
          >
            <T color="#fff" bold>
              {Math.round(pose.scale * 100)}%
            </T>
          </Pressable>
          <Tool
            Icon={Plus}
            label={hr ? 'Povećaj' : 'Zoom in'}
            disabled={pose.scale >= 5}
            onPress={() => change({ ...pose, scale: pose.scale + 0.5 })}
          />
        </View>
      </View>
    </>
  );
}

// Preserve the frame while paused. A user refresh explicitly resumes playback.
function useRadar(animated: boolean, paused: boolean) {
  const [image, setImage] = useState<ImageRecord & { still?: boolean }>();
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [count, bump] = useState(0);
  const force = useRef(false);
  const [now, clock] = useState(Date.now);
  const [visible, setVisible] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setVisible(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!visible) return;
    clock(Date.now());
    const timer = setInterval(() => clock(Date.now()), 60000);
    return () => clearInterval(timer);
  }, [visible]);
  useEffect(() => {
    if (!visible || paused) {
      setBusy(false);
      return;
    }
    let live = true;
    async function update() {
      setBusy(true);
      const old = await saved(animated);
      if (!live) return;
      if (old) setImage(old);
      try {
        const request = radar(animated, force.current);
        force.current = false;
        const data = await request;
        if (live) {
          setImage(data);
          setFailed(false);
          clock(Date.now());
        }
      } catch {
        // A stored static PNG can still be useful when the GIF is unavailable.
        const still = animated && !old ? await saved(false) : undefined;
        if (live) {
          if (still) setImage({ ...still, still: true });
          setFailed(true);
        }
      } finally {
        if (live) setBusy(false);
      }
    }
    void update();
    const timer = archive ? undefined : setInterval(() => void update(), 300000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [animated, count, visible, paused]);
  const age = image && now - (image.modified ?? image.loaded);
  const stale = failed || (age != null && (age > 20 * 60000 || age < -5 * 60000));
  return {
    image,
    busy,
    stale,
    visible,
    refresh() {
      force.current = true;
      bump((i) => i + 1);
    },
    invalidImage() {
      setFailed(true);
      setImage(undefined);
    },
  };
}

export function RadarView({ open }: { open?: () => void }) {
  const { c, hr } = useUI();
  const [full, setFull] = useState(false);
  const [paused, pause] = useState(false);
  const [unsupported, setUnsupported] = useState<string>();
  const cursor = useRef({ uri: '', index: 0 });
  const { image, busy, stale, refresh, visible, invalidImage } = useRadar(!open, paused);
  const canPlay = !open && !!image && !image.still && unsupported !== image.uri;
  const fallback = useCallback(() => {
    pause(false);
    setUnsupported(image?.uri);
  }, [image?.uri]);
  function reload() {
    pause(false);
    refresh();
  }
  const label = hr ? 'Otvori radar' : 'Open radar';
  const title = hr ? 'Radar oborina' : 'Precipitation radar';
  const stamp =
    archive && !image?.modified
      ? archive
      : image
        ? (image.modified ? (hr ? 'Datoteka' : 'File') : hr ? 'Preuzeto' : 'Fetched') +
          ' ' +
          formatTime(image.modified ?? image.loaded)
        : '';
  const player = image && (
    <RadarImage
      uri={image.uri}
      cursor={cursor}
      animated={canPlay}
      playing={!open && !paused && visible}
      onUnsupported={fallback}
      onError={() => {
        pause(false);
        setFull(false);
        invalidImage();
      }}
    />
  );
  const play = canPlay && (
    <Tool
      Icon={paused ? Play : Pause}
      label={
        paused
          ? hr
            ? 'Pokreni animaciju'
            : 'Play animation'
          : hr
            ? 'Pauziraj animaciju'
            : 'Pause animation'
      }
      caption={full ? undefined : paused ? (hr ? 'Pokreni' : 'Play') : hr ? 'Pauza' : 'Pause'}
      onPress={() => pause((p) => !p)}
    />
  );
  const reloadButton = !archive && (
    <Tool
      Icon={RefreshCw}
      label={hr ? 'Osvježi radar' : 'Refresh radar'}
      disabled={busy}
      onPress={reload}
    />
  );
  const source = (
    <View style={[s.between, { paddingVertical: 10, paddingHorizontal: 12, flexWrap: 'wrap' }]}>
      <T size={12} color={c.muted}>
        {!!archive && (hr ? 'Arhiva · ' : 'Archive · ')}
        {full && image?.still && (hr ? 'Statična snimka · ' : 'Still image · ')}
        Izvor: DHMZ
      </T>
      <T size={12} color={stale ? c.accent : c.muted}>
        {stamp}
        {stale ? (hr ? ' · Zastarjelo' : ' · Stale') : ''}
      </T>
    </View>
  );
  return (
    <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center' }}>
      <Panel
        Icon={Radar}
        title={title}
        side={open ? <Tool Icon={Play} label={label} onPress={open} /> : reloadButton}
      >
        {image ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                open
                  ? hr
                    ? 'Prikaži animirane snimke'
                    : 'View animated radar'
                  : hr
                    ? 'Radar preko cijelog zaslona'
                    : 'Full screen radar'
              }
              onPress={open ?? (() => setFull(true))}
              style={{ width: '100%', aspectRatio: aspect, backgroundColor: c.raised }}
            >
              {!full && player}
            </Pressable>
            {!open && (
              <View
                style={[
                  s.between,
                  { backgroundColor: marine, paddingHorizontal: 13, paddingVertical: 4 },
                ]}
              >
                {play}
                <Tool
                  Icon={Maximize2}
                  label={hr ? 'Povećaj snimku' : 'Enlarge image'}
                  caption={hr ? 'Povećaj' : 'Enlarge'}
                  onPress={() => setFull(true)}
                />
              </View>
            )}
            {stale && (
              <T size={13} color={c.accent} style={{ backgroundColor: c.warn, padding: 12 }}>
                {image.still
                  ? hr
                    ? 'Animacija nije dostupna. Prikazana je spremljena statična snimka.'
                    : 'Animation unavailable. Showing a saved still image.'
                  : hr
                    ? 'Zadnja spremljena snimka može biti zastarjela.'
                    : 'Last saved image may be out of date.'}
              </T>
            )}
            {source}
            {!open && (
              <T
                regular
                size={13}
                color={c.muted}
                style={{ paddingHorizontal: 12, paddingBottom: 14, lineHeight: 19 }}
              >
                {hr
                  ? 'Vrijeme mjerenja oborina piše na svakoj snimci.'
                  : 'Each frame shows the time of the observed precipitation.'}
                {!archive &&
                  !paused &&
                  (hr ? ' Osvježavanje svakih 5 minuta.' : ' Refreshes every 5 minutes.')}
              </T>
            )}
          </>
        ) : busy ? (
          <ActivityIndicator color={c.primary} style={{ height: 160 }} />
        ) : (
          <Pressable
            accessibilityRole="button"
            style={[s.center, { minHeight: 90, padding: 16 }]}
            onPress={reload}
          >
            <T color={c.primary}>
              {hr ? 'Radar nije dostupan. Pokušaj ponovno.' : 'Radar unavailable. Tap to retry.'}
            </T>
          </Pressable>
        )}
      </Panel>
      {full && image && (
        <Modal
          visible
          onRequestClose={() => setFull(false)}
          statusBarTranslucent
          navigationBarTranslucent
          supportedOrientations={['portrait', 'landscape']}
        >
          <SafeAreaView style={{ flex: 1, backgroundColor: marine }}>
            <View style={[s.row, { paddingHorizontal: 6, borderBottomWidth: 1.5, borderColor: gold }]}>
              <Tool Icon={X} label={hr ? 'Zatvori' : 'Close'} onPress={() => setFull(false)} />
              <T size={17} color="#fff" style={s.flex}>
                {title}
              </T>
              {reloadButton}
            </View>
            <View style={{ flex: 1, backgroundColor: '#0a2436' }}>
              <Zoom playback={play}>{player}</Zoom>
            </View>
            <View style={{ backgroundColor: c.card }}>{source}</View>
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
}
