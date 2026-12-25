import React, { useEffect, useMemo, useRef } from 'react';
import { AppState, Linking } from 'react-native';
import WebView from 'react-native-webview';
import satellite from '../radar/satellite.json';

const local = 'https://meteoradar.invalid/';
const sources = [
  'https://www.dwd.de/copyright',
  satellite.homepage,
  satellite.sourceUrl,
  satellite.licenseUrl,
  'https://www.earthdata.nasa.gov/data/tools/worldview',
  'https://www.eumetsat.int/',
  'https://meteo.hr/',
  'https://www.openstreetmap.org/copyright',
  'https://creativecommons.org/licenses/by/4.0/',
  'https://eumetnet.github.io/openradardata-documentation/1-ORD-API-overview/',
];
function open(url: string) {
  if (sources.includes(url)) void Linking.openURL(url).catch(() => {});
}
export function MapSurface({ html, title, payload }: { html: string; title: string; payload: string }) {
  const ref = useRef<WebView>(null);
  const send = React.useCallback(() => {
    ref.current?.injectJavaScript(
      'window.radarPoints && window.radarPoints(' + JSON.stringify(payload) + ');true;',
    );
  }, [payload]);
  useEffect(send, [send]);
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
      onLoad={send}
      accessibilityLabel={title}
      originWhitelist={['*']}
      applicationNameForUserAgent="RasoWeather/0.8.0 (hr.rasodigital.rasoweather; github.com/mojribolov/MeteoRadar)"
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
      domStorageEnabled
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
