import React, { useEffect, useRef } from 'react';
import { Image } from 'expo-image';

export type RadarImageProps = {
  uri: string;
  // The web decoder exposes individual frames. Keep the same frame when zoom opens.
  cursor: React.RefObject<{ uri: string; index: number }>;
  animated: boolean;
  playing: boolean;
  onError: () => void;
  onUnsupported: () => void;
};

export function RadarImage({ uri, animated, playing, onError, onUnsupported }: RadarImageProps) {
  const ref = useRef<Image>(null);
  useEffect(() => {
    const view = ref.current;
    if (!view || !animated) return;
    const change = playing ? view.startAnimating() : view.stopAnimating();
    void change.catch(onUnsupported);
  }, [animated, playing, onUnsupported]);
  return (
    <Image
      ref={ref}
      source={{ uri }}
      cachePolicy="none"
      contentFit="contain"
      style={{ width: '100%', height: '100%' }}
      autoplay={playing}
      onError={onError}
    />
  );
}
