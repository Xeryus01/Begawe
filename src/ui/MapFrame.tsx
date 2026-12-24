import { useEffect, useRef } from 'react';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import { SITE_URL } from '@/lib/brand';
import type { LatLng } from '@/lib/types';
import { MAP_PAGE, readPoint, type MapData } from './mapPage';

export function MapFrame({ data, height, radius = 0, onPoint }: { data: MapData; height: number; radius?: number; onPoint?: (p: LatLng) => void }) {
  const view = useRef<WebView<object>>(null), js = `show(${JSON.stringify(data)});true;`;
  useEffect(() => { view.current?.injectJavaScript(`window.show&&${js}`); }, [js]);
  // baseUrl membuat permintaan ubin menyebut asal app, sesuai aturan OpenStreetMap.
  return <WebView<object> ref={view} accessibilityLabel="Peta" source={{ html: MAP_PAGE, baseUrl: SITE_URL }} originWhitelist={['*']} nestedScrollEnabled style={{ height, flex: 0, borderRadius: radius, overflow: 'hidden' }}
    onLoadEnd={() => view.current?.injectJavaScript(js)} onMessage={(e: WebViewMessageEvent) => { const p = readPoint(e.nativeEvent.data); if (p) onPoint?.(p); }} />;
}
