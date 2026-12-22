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
export function loadTextures() {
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
