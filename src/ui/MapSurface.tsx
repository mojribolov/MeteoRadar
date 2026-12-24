import React, { useEffect, useMemo, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import WebView from 'react-native-webview';

const local = 'https://meteoradar.invalid/';
const sources = [
  'https://www.openstreetmap.org/copyright',
  'https://creativecommons.org/licenses/by/4.0/',
  'https://eumetnet.github.io/openradardata-documentation/1-ORD-API-overview/',
];
function open(url: string) {
  if (sources.includes(url)) void Linking.openURL(url).catch(() => {});
}
export function MapSurface({ html, title }: { html: string; title: string }) {
  const ref = useRef<WebView>(null);
  const source = useMemo(() => ({ html, baseUrl: local }), [html]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      ref.current?.injectJavaScript(
        'window.radarActive && window.radarActive(' + String(state === 'active') + '); true;',
      );
    });
    return () => sub.remove();
  }, []);
  return (
    <WebView
      ref={ref}
      source={source}
      accessibilityLabel={title}
      originWhitelist={['*']}
      applicationNameForUserAgent="MeteoRadar/0.3.0 (hr.rasodigital.meteoradar; github.com/mojribolov/MeteoRadar)"
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never"
      geolocationEnabled={false}
      thirdPartyCookiesEnabled={false}
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}
      scrollEnabled={false}
      overScrollMode="never"
      setBuiltInZoomControls={false}
      cacheEnabled
      onOpenWindow={(e) => open(e.nativeEvent.targetUrl)}
      onShouldStartLoadWithRequest={(req) => {
        if (req.url === local || req.url === 'about:blank') return true;
        open(req.url);
        return false;
      }}
      style={{ flex: 1, backgroundColor: '#0d4767' }}
    />
  );
}
