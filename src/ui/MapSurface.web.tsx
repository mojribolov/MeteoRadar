import React from 'react';

export function MapSurface({ html, title, payload }: { html: string; title: string; payload: string }) {
  const ref = React.useRef<HTMLIFrameElement>(null);
  const send = React.useCallback(() => {
    const frame = ref.current?.contentWindow as (Window & { radarPoints?: (json: string) => void }) | null;
    frame?.radarPoints?.(payload);
  }, [payload]);
  React.useEffect(send, [send]);
  return (
    <iframe
      ref={ref}
      onLoad={send}
      title={title}
      srcDoc={html}
      referrerPolicy="strict-origin-when-cross-origin"
      style={{
        border: 0,
        width: '100%',
        height: '100%',
        display: 'block',
        flex: 1,
        backgroundColor: '#0d4767',
      }}
    />
  );
}
