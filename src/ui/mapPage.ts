// Halaman peta OpenStreetMap, dipakai di web (iframe) dan di Android bila kunci Google Maps belum dipasang (WebView).
// shortcut: ubin umum OpenStreetMap hanya untuk pemakaian ringan, pasang kunci Google Maps atau penyedia ubin sebelum dibuka luas.
import type { LatLng } from '@/lib/types';
export type MapData = { pin?: LatLng; from?: LatLng | null; to?: LatLng | null; line?: LatLng[] };
const CDN = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
export const MAP_PAGE = `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="${CDN}.css" integrity="sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H" crossorigin="anonymous">
<script src="${CDN}.js" integrity="sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH" crossorigin="anonymous"></script>
<style>html,body,#m{height:100%;margin:0;background:#E3F1EE}.p{box-sizing:border-box;border:4px solid #fff;border-radius:50%;box-shadow:0 2px 8px #0006}.from,.pin{background:#0B6F63}.to{background:#12211F;border-radius:8px}</style></head>
<body><div id="m"></div><script>
var peta,ada={},garis,terakhir;
function kirim(p){var s=JSON.stringify({lat:p.lat,lng:p.lng});window.ReactNativeWebView?ReactNativeWebView.postMessage(s):parent.postMessage(s,'*')}
function tanda(nama,p,judul,geser){
  if(!p){if(ada[nama]){ada[nama].remove();delete ada[nama]}return}
  if(ada[nama]){ada[nama].setLatLng(p);return}
  var k=ada[nama]=L.marker(p,{icon:L.divIcon({className:'p '+nama,iconSize:[30,30]}),title:judul,alt:judul,draggable:!!geser}).addTo(peta);
  if(geser)k.on('dragend',function(){kirim(k.getLatLng())});
}
function show(d){
  if(!window.L)return;
  var pusat=d.pin||d.from||d.to;if(!pusat)return;
  if(!peta){
    peta=L.map('m',{zoomControl:false}).setView(pusat,16);peta.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(peta);
    if(d.pin)peta.on('click',function(e){kirim(e.latlng)});
  }
  tanda('pin',d.pin,'Lokasi Anda',true);tanda('to',d.to,'Tujuan');tanda('from',d.from,'Penyedia');
  if(garis){garis.remove();garis=null}
  if(d.line&&d.line.length>1)garis=L.polyline(d.line,{color:'#0B6F63',weight:5}).addTo(peta);
  if(d.pin)peta.panTo(d.pin);
  else if(d.from&&(!terakhir||peta.distance(terakhir,d.from)>80)){terakhir=d.from;if(d.to)peta.fitBounds([d.from,d.to],{padding:[60,60],maxZoom:17});else peta.panTo(d.from)}
}
window.addEventListener('message',function(e){if(e.source===parent&&parent!==window)show(JSON.parse(e.data))});
</script></body></html>`;
export function readPoint(s: unknown): LatLng | null {
  try { const p = JSON.parse(String(s)); return Number.isFinite(p?.lat) && Number.isFinite(p?.lng) ? { lat: p.lat, lng: p.lng } : null; } catch { return null; }
}
