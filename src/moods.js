// Que cada nivel se recuerde por algo: hora, clima, colores y un monumento propio en el mar.
// Todo esto es solo dibujo: no cambia choques, ni niveles validados, ni sombras.
import * as THREE from 'three';
import { Mesher, C, vertexMat } from './psx.js';

export const Weather = Object.freeze({ SNOW: 'snow', RAIN: 'rain', LEAVES: 'leaves' });
const GREEN = ['#5f9a58', '#74ab5e', '#4f8a5c'];
// La primera isla cambia por completo en cada nivel: es la que más se compara
const BARRIO = [
  { mark: 'faro' },
  { mark: 'barco', ground: 'sand', walls: ['fCream', 'fPastel', 'fPlants', 'fPastel'], sky: '#e6fbff', fog: '#c8f0ea', sea: '#6fdcd8', tint: '#fff8e8' },
  { mark: 'castillo', ground: 'tiles', walls: ['fBrick', 'fDeco', 'fBrick', 'fCream'], sky: '#ffb070', fog: '#f5b183', sun: '#ffc27a', amb: '#a07a94', sea: '#c98a86', tint: '#ffe2c4' },
  { mark: 'iceberg', ground: 'snow', roof: 'snow', walls: ['fPink', 'fPastel', 'fBrick', 'fPink'], sky: '#eef4ff', fog: '#dce8f2', sun: '#f4f8ff', amb: '#a2b4cc', sea: '#8fc4dc', tint: '#ffffff', trees: ['#dfeaf2', '#c9dbe8', '#5d8a78'], weather: Weather.SNOW },
  { mark: 'vuelta', ground: 'tiles', floor: '#8a88b8', walls: ['fNight', 'fViolet', 'fNight', 'fViolet'], sky: '#2f3688', fog: '#232860', sun: '#98a2ff', amb: '#7472ba', sea: '#24377c', night: true, trees: ['#2b4a6a', '#35417a'] },
  { mark: 'molinos', ground: 'grass', floor: '#e8c070', walls: ['fBrick', 'fCream', 'fPink', 'fBrick'], sky: '#ffe6b8', fog: '#efd6a6', sun: '#ffe0a0', amb: '#a8957c', sea: '#6fa7a4', tint: '#fff0d4', trees: ['#d8782c', '#c9542a', '#e2a534'], weather: Weather.LEAVES },
  { mark: 'volcan', ground: 'grass', floor: '#a8bcb0', walls: ['fGrey', 'fPlants', 'fGrey', 'fGlass'], sky: '#8f9cae', fog: '#8a97a6', sun: '#cfd8e4', amb: '#8390a2', sea: '#4f7486', tint: '#d4dce4', trees: ['#3f6e58', '#4b7a5c'], weather: Weather.RAIN },
  { mark: 'cohete', ground: 'tiles', floor: '#ffd9e6', walls: ['fPastel', 'fPink', 'fDeco', 'fPastel'], sky: '#ffc4dc', fog: '#f6bcd0', sun: '#fff0ea', amb: '#b494b6', sea: '#8fb4e0', tint: '#ffeaf2', trees: ['#f09ac0', '#e87fae', '#f7bdd4'] },
  { mark: 'piramides', ground: 'sand', walls: ['fCream', 'fDeco', 'fCream', 'fDeco'], sky: '#fff0c0', fog: '#f0dca4', sun: '#fff2c0', amb: '#b09c7c', sea: '#5cc0b8', tint: '#ffeec8', trees: ['#8a9a4a', '#7a8a40'] },
  { mark: 'obelisco', ground: 'asphalt', walls: ['fGlass', 'fNight', 'fDeco', 'fViolet'], sky: '#7a4a9c', fog: '#6a3f86', sun: '#ffb0d0', amb: '#8a68aa', sea: '#4a3a84', tint: '#ffe0f4', night: true, trees: ['#4a4a8a', '#5a4a9a'] },
];
// Las demás islas conservan su personalidad y cambian de hora
const HOURS = [
  null, { sky: '#ffa866', fog: '#f0a878', sun: '#ffbe7a', k: 0.5 }, { sky: '#e4f8ff', fog: '#cdeeee', sun: '#fff8e0', k: 0.45 },
  { sky: '#93a0b2', fog: '#8f9cab', sun: '#d0d8e4', k: 0.55, weather: Weather.RAIN }, { sky: '#4a4a96', fog: '#46427e', sun: '#a8a4ff', k: 0.55 },
  { sky: '#ffc4dc', fog: '#f2bccc', sun: '#fff0ea', k: 0.5 }, { sky: '#ffe2a8', fog: '#eed2a0', sun: '#ffe2a4', k: 0.5, weather: Weather.LEAVES },
  { sky: '#a8e0d0', fog: '#a4d4c4', sun: '#f0fff0', k: 0.4 }, { sky: '#eaf0fa', fog: '#dae4ee', sun: '#f4f8ff', k: 0.55, weather: Weather.SNOW }, { sky: '#d87878', fog: '#c87878', sun: '#ffb09a', k: 0.5 },
];
const MARKS = ['faro', 'barco', 'castillo', 'iceberg', 'vuelta', 'molinos', 'volcan', 'cohete', 'piramides', 'obelisco'];
const mix = (a, b, k) => '#' + C(a).lerp(C(b), k).getHexString();

export function themeFor(base, level) {
  const i = level.n % 10, isl = level.island;
  if (isl === 0) return { trees: GREEN, ...base, ...BARRIO[i] };
  const h = HOURS[i], T = { trees: GREEN, ...base, mark: MARKS[(i * 3 + isl) % 10] };
  if (h) {
    const k = h.k * (base.night ? 0.45 : 1);
    T.sky = mix(T.sky, h.sky, k); T.fog = mix(T.fog, h.fog, k); T.sun = mix(T.sun, h.sun, k); T.sea = mix(T.sea, h.fog, k * 0.35);
    T.weather = h.weather;
  }
  return T;
}

// Monumentos: silueta grande, afuera del mapa, siempre adelante al arrancar. No se pueden tocar.
const BUILD = {
  faro(m) { const w = C('#f6efe0'), r = C('#cf4a40'); m.loft([[0, 8, 8, 0, 0, w], [13, 7, 7, 0, 0, w], [13, 7, 7, 0, 0, r], [27, 6, 6, 0, 0, r], [27, 6, 6, 0, 0, w], [41, 5, 5, 0, 0, w], [41, 5, 5, 0, 0, r], [54, 4.5, 4.5, 0, 0, r], [55, 7, 7, 0, 0, w], [57, 7, 7, 0, 0, w]], 10); m.loft([[57, 4, 4, 0, 0, C('#ffe27a')], [64, 4, 4, 0, 0, C('#ffe27a')], [64, 5.5, 5.5, 0, 0, r], [70, 0.4, 0.4, 0, 0, r]], 8); },
  barco(m) { const b = C('#7d5238'), s = C('#f4ead2'), k = C('#4c3428'); m.loft([[-2, 22, 6, 0, 0, k], [6, 30, 9, 0, 0, b], [12, 33, 10, 0, 0, b]], 8); m.box(24, 16, 0, 7, 5, 7, 0, b); for (const [x, h] of [[-16, 50], [4, 62], [20, 44]]) { m.box(x, h / 2, 0, 0.9, h / 2, 0.9, 0, k); m.box(x, h * 0.72, -1.5, 9, h * 0.16, 0.5, 0, s); m.box(x, h * 0.4, -1.5, 11, h * 0.13, 0.5, 0, s); } m.box(8, 63, 0, 5, 3, 0.3, 0, C('#2a2a30')); },
  castillo(m) { const g = C('#a9a4a0'), r = C('#b4503e'); m.box(0, 13, 0, 26, 13, 10, 0, g); for (const [x, h] of [[-27, 34], [27, 34], [-10, 46], [10, 46]]) { m.loft([[0, 6, 6, x, 0, g], [h, 5.5, 5.5, x, 0, g], [h, 7.5, 7.5, x, 0, g], [h + 4, 7.5, 7.5, x, 0, g], [h + 4, 8, 8, x, 0, r], [h + 20, 0.3, 0.3, x, 0, r]], 8); } m.box(0, 8, -10.2, 5, 8, 0.4, 0, C('#54443c')); },
  iceberg(m) { const a = C('#eef8ff'), b = C('#a8d4ec'); m.loft([[-2, 26, 18, 0, 0, b], [14, 22, 14, 3, 0, a], [34, 12, 9, -4, 0, b], [58, 1, 1, -8, 0, a]], 6); m.loft([[-2, 14, 12, 26, 0, a], [16, 8, 7, 25, 0, b], [30, 0.5, 0.5, 27, 0, a]], 5); m.loft([[-2, 12, 10, -28, 0, b], [22, 0.5, 0.5, -26, 0, a]], 5); },
  molinos(m) { const w = C('#f3e6cc'), r = C('#a8553f'), s = C('#e8dcc0'); for (const [x, h] of [[-26, 34], [0, 48], [28, 38]]) { m.loft([[0, 8, 8, x, 0, w], [h, 5, 5, x, 0, w], [h, 6, 6, x, 0, r], [h + 8, 0.4, 0.4, x, 0, r]], 8); for (let k = 0; k < 4; k++) { const a = 0.5 + k * 1.571, c = Math.cos(a), n = Math.sin(a), L = h * 0.5, p = (u, v) => [x + c * u - n * v, h - 2 + n * u + c * v, -7]; const q = [p(1, -1), p(1, 3), p(L, 3), p(L, -1)]; m.quad(...q, s); m.quad(...[...q].reverse(), s); } } },
  volcan(m) { const a = C('#6a5a58'), l = C('#ff8a3a'); m.loft([[-2, 46, 40, 0, 0, C('#5f7a5c')], [16, 32, 28, 0, 0, a], [40, 16, 14, 0, 0, a], [54, 10, 9, 0, 0, C('#4c4244')], [55, 7, 6, 0, 0, l]], 9); m.loft([[52, 3, 2, -9, -8, l], [34, 5, 2, -17, -13, l], [18, 3, 2, -25, -20, l]].reverse(), 5); const s = C('#b4aeb0'); m.loft([[56, 4, 4, 0, 0, s], [66, 11, 9, 5, 0, s], [80, 16, 11, 14, 0, s], [90, 6, 5, 22, 0, s]], 7); },
  cohete(m) { const w = C('#f4f0ec'), r = C('#e0607e'), b = C('#6cb4dc'); m.loft([[6, 6, 6, 0, 0, r], [12, 9, 9, 0, 0, w], [34, 10, 10, 0, 0, w], [50, 8, 8, 0, 0, w], [50, 8, 8, 0, 0, r], [68, 0.5, 0.5, 0, 0, r]], 10); m.loft([[34, 3, 1, 0, -9.6, b], [38, 4.5, 1, 0, -9.6, b], [42, 3, 1, 0, -9, b]], 8); for (const s of [-1, 1]) { const q = [[s * 8, 26, 0], [s * 20, 2, 0], [s * 8, 8, 0]]; m.tri(...q, r); m.tri(...[...q].reverse(), r); } m.box(-22, 24, 4, 1.5, 24, 1.5, 0, C('#8a90a0')); m.box(-15, 40, 4, 7, 1, 1, 0, C('#8a90a0')); },
  piramides(m) { const a = C('#dcb878'), b = C('#c89e60'); for (const [x, h, z] of [[0, 52, 0], [-40, 34, -6], [36, 28, -8]]) m.loft([[-2, h, h, x, z, b], [h, 0.3, 0.3, x, z, a]], 4, 0.785); },
  obelisco(m) { const w = C('#fbf4ea'); m.box(0, 3, 0, 10, 3, 10, 0, C('#b8aeb4')); m.loft([[6, 8, 8, 0, 0, w], [66, 5, 5, 0, 0, w], [76, 0.3, 0.3, 0, 0, w]], 4, 0.785); m.box(0, 60, -4.2, 1, 2, 0.5, 0, C('#6a5a78')); },
};
export function addLandmark(world) {
  const { level, theme: T } = world, side = level.n % 2 ? 1 : -1, a = side * 0.32, R = level.radius + 78;
  const g = new THREE.Group(), fog = C(T.fog), far = (m) => { for (let i = 0; i < m.c.length; i += 3) { m.c[i] += (fog.r - m.c[i]) * 0.38; m.c[i + 1] += (fog.g - m.c[i + 1]) * 0.38; m.c[i + 2] += (fog.b - m.c[i + 2]) * 0.38; } const mat = vertexMat(); mat.fog = false; return m.mesh(mat); };
  g.position.set(Math.sin(a) * R, -1.5, Math.cos(a) * R); g.rotation.y = a;
  const base = new Mesher(); base.loft([[-2, 44, 26, 0, 0, C('#d8bc84')], [1.5, 38, 20, 0, 0, C('#d8bc84')]], 11);
  if (T.mark !== 'iceberg' && T.mark !== 'barco') g.add(far(base));
  if (T.mark === 'vuelta') {
    const w = new Mesher(), legs = new Mesher(), N = 16, cols = ['#ffd21f', '#e85a8a', '#5ac8e8', '#8ae06a'].map(C), c = C('#e8e4f4');
    for (let i = 0; i < N; i++) { const p = (k, r, z) => { const q = (k / N) * 6.2832; return [Math.sin(q) * r, Math.cos(q) * r, z]; }; for (const f of [0, 1]) { const q = [p(i, 27, 0), p(i + 1, 27, 0), p(i + 1, 30, 0), p(i, 30, 0)], s = [p(i - 0.06, 2, 0), p(i + 0.06, 2, 0), p(i + 0.06, 28, 0), p(i - 0.06, 28, 0)]; w.quad(...(f ? q : q.reverse()), c); w.quad(...(f ? s : s.reverse()), c); } const b = p(i, 31, 0); w.box(b[0], b[1], 0, 2.6, 2.6, 2.6, 0, cols[i % 4]); }
    for (const s of [-1, 1]) for (const f of [0, 1]) { const q = [[s * 20, 0, 1], [s * 24, 0, 1], [s * 1.5, 38, 1], [-s * 1.5, 38, 1]]; legs.quad(...(f ? q : q.reverse()), C('#8a84b0')); }
    const wheel = far(w); wheel.position.y = 37; g.add(wheel, far(legs)); world.updaters.push((t) => { wheel.rotation.z = t * 0.12; });
  } else { const m = new Mesher(); BUILD[T.mark](m); g.add(far(m)); }
  world.root.add(g);
}

// Nieve, lluvia u hojas: una caja de partículas que acompaña a la cámara
export function addWeather(world, cam) {
  const kind = world.theme.weather;
  if (!kind) return;
  const n = kind === Weather.LEAVES ? 40 : 110, S = 44, rain = kind === Weather.RAIN, o = new THREE.Object3D();
  const geo = rain ? new THREE.BoxGeometry(0.035, 1.3, 0.035) : new THREE.BoxGeometry(0.2, 0.2, 0.05);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: rain ? '#c4d4e4' : '#ffffff', transparent: true, opacity: rain ? 0.5 : 0.9, depthWrite: false, fog: false }), n);
  mesh.frustumCulled = false;
  const seed = Array.from({ length: n }, () => [Math.random() * S, Math.random() * S, Math.random() * S, 0.7 + Math.random() * 0.6]);
  if (kind === Weather.LEAVES) seed.forEach((_, i) => mesh.setColorAt(i, C(['#d8782c', '#c9542a', '#e2a534'][i % 3])));
  const fall = rain ? 38 : kind === Weather.SNOW ? 5 : 3, wrap = (v, c) => c + ((((v - c) % S) + S * 1.5) % S) - S / 2;
  world.root.add(mesh);
  world.weatherTick = (t, cam) => {
    seed.forEach((q, i) => {
      const sway = rain ? 0 : Math.sin(t * 1.3 + i) * 1.5;
      o.position.set(wrap(q[0] + sway, cam.position.x), wrap(q[1] - t * fall * q[3], cam.position.y), wrap(q[2], cam.position.z));
      if (!rain) o.rotation.set(t * q[3], t * 1.4 + i, 0);
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
}
