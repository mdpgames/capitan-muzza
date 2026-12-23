// Texturas de Codex, recortadas a 128 px por herramientas/recortar-arte.mjs
import * as THREE from 'three';
import FILES from '../arte/tex/*.png';

export const TEX = {};
// Cielo: nubes más chicas y juntas al horizonte; arriba queda el color liso
export function skyTexture() {
  const t = TEX.sky.clone();
  t.wrapT = THREE.ClampToEdgeWrapping; t.repeat.set(4, 1.9); t.offset.set(0, -0.42); t.needsUpdate = true;
  return t;
}
// Nieve: ruido claro hecho en el momento
function snowTexture() {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) { const v = 226 + ((i * 7919 + (i >> 5) * 104729) % 23); d.set([v, v + 3, 255, 255], i * 4); }
  const t = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
// Flechas de las rampas: una franja en diagonal que, con las dos caras, forma una punta hacia adelante
function rampTexture() {
  const n = 32, d = new Uint8Array(n * n * 4);
  for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const on = ((v + u * 0.7) / n) % 1 < 0.34, edge = u < 2; d.set(on || edge ? [255, 246, 228, 255] : [38, 150, 160, 255], (v * n + u) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true;
  return t;
}
export function loadTextures() {
  TEX.snow = snowTexture(); TEX.ramp = rampTexture();
  return Promise.all(Object.entries(FILES).map(([name, url]) => new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => {
      const t = new THREE.Texture(img);
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestMipmapLinearFilter;
      t.needsUpdate = true;
      TEX[name] = t; ok();
    };
    img.onerror = () => fail(new Error('textura ' + name));
    img.src = url;
  })));
}
