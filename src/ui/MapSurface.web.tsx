import React from 'react';

export function MapSurface({ html, title }: { html: string; title: string }) {
  return (
    <iframe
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
