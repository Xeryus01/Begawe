import { useEffect, useRef } from 'react';
import type { LatLng } from '@/lib/types';
import { MAP_PAGE, readPoint, type MapData } from './mapPage';

export function MapFrame({ data, height, radius = 0, onPoint }: { data: MapData; height: number; radius?: number; onPoint?: (p: LatLng) => void }) {
  const frame = useRef<HTMLIFrameElement>(null), text = JSON.stringify(data), onPointRef = useRef(onPoint);
  useEffect(() => { onPointRef.current = onPoint; });
  const send = () => frame.current?.contentWindow?.postMessage(text, window.location.origin);
  useEffect(send, [text]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const f = (e: MessageEvent) => { if (e.source !== frame.current?.contentWindow) return; const p = readPoint(e.data); if (p) onPointRef.current?.(p); };
    window.addEventListener('message', f); return () => window.removeEventListener('message', f);
  }, []);
  return <iframe ref={frame} title="Peta" srcDoc={MAP_PAGE} onLoad={send} style={{ height, width: '100%', border: 0, display: 'block', borderRadius: radius }} />;
}
