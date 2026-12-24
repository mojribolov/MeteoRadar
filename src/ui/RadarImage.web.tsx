import React, { useEffect, useRef } from 'react';
import type { RadarImageProps } from './RadarImage';

// Drawing a moving <img> to canvas can capture frame zero rather than the
// visible frame. Decode just one complete frame at a time from the local blob.
export function RadarImage({ uri, cursor, animated, playing, onError, onUnsupported }: RadarImageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const control = useRef<(play: boolean) => void>(() => {});
  const active = useRef(playing);
  useEffect(() => {
    active.current = playing;
    control.current(playing);
  }, [playing]);
  useEffect(() => {
    if (!animated) return;
    let disposed = false;
    let decoder: ImageDecoder | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function init() {
      const ctx = canvas.current?.getContext('2d');
      if (!ctx || typeof ImageDecoder === 'undefined') throw Error('Unsupported decoder');
      const data = await (await fetch(uri)).arrayBuffer();
      if (disposed) return;
      const gif = (decoder = new ImageDecoder({ data, type: 'image/gif', preferAnimation: true }));
      await gif.tracks.ready;
      if (disposed) return;
      const total = gif.tracks.selectedTrack?.frameCount;
      if (!total || total < 2) throw Error('No animated frames');
      let next = cursor.current.uri === uri ? cursor.current.index : 0;
      let loading = false;
      const draw = async () => {
        if (loading || disposed) return;
        loading = true;
        try {
          const { image } = await gif.decode({ frameIndex: next });
          try {
            if (disposed) return;
            ctx.drawImage(image, 0, 0);
            cursor.current = { uri, index: next };
            next = (next + 1) % total;
            if (active.current)
              timer = setTimeout(draw, Math.max(20, (image.duration ?? 100000) / 1000));
          } finally {
            image.close();
          }
        } catch {
          if (!disposed) onUnsupported();
        } finally {
          loading = false;
        }
      };
      control.current = (play) => {
        clearTimeout(timer);
        if (play) void draw();
      };
      void draw();
    }
    void init().catch(() => {
      if (!disposed) onUnsupported();
    });
    return () => {
      disposed = true;
      control.current = () => {};
      clearTimeout(timer);
      decoder?.close();
    };
  }, [uri, cursor, animated, onUnsupported]);

  const style = { width: '100%', height: '100%', display: 'block' };
  return animated ? (
    <canvas ref={canvas} width={720} height={751} style={style} />
  ) : (
    <img
      alt=""
      src={uri}
      style={{ ...style, objectFit: 'contain' }}
      draggable={false}
      onError={onError}
    />
  );
}
