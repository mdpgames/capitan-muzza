// Arma la isla en 3D a partir de un nivel: ciudad, agua, anillos y obstáculos.
import * as THREE from 'three';
import { Mesher, C, vertexMat } from './psx.js';
import { TEX, skyTexture } from './textures.js';
import { pizzaMesh } from './hero.js';
import { makeRng } from './rng.js';
import { themeFor, addLandmark, addWeather } from './moods.js';
import { ringPos, RING_R } from './sim.js';
import { Hazard, toWorld, rightOf, pulse, craneAngle, bladeAngle, balloonPos, laserY, pressGap, dronePos } from './hazards.js';
import { ridgeAt, RAMP_H, RAMP_W, SLOPE } from './ramps.js';

// Paleta de cada isla. La ciudad va apagada: el color fuerte queda para anillos (amarillo) y peligros (rojo).
export const THEMES = {
  barrio: { sky: '#d4f3ff', fog: '#a9dfe2', sun: '#fff1cf', amb: '#8fb2c4', sea: '#4fb6c4', walls: ['fCream', 'fPink', 'fPastel', 'fPlants'], ground: 'grass', tint: '#ffffff' },
  obra: { sky: '#fff0d8', fog: '#e6d6b4', sun: '#fff0cc', amb: '#a39a94', sea: '#58a9b0', walls: ['fGrey', 'fBrick', 'fCream', 'fGrey'], ground: 'sand', tint: '#f5e8d5' },
  molinos: { sky: '#cdeeff', fog: '#bfe6ea', sun: '#fff6d8', amb: '#93b8b4', sea: '#4aa9cf', walls: ['fPastel', 'fPink', 'fPastel', 'fCream'], ground: 'grass', tint: '#ffffff' },
  fabrica: { sky: '#e0bfae', fog: '#b99a90', sun: '#ffd6b0', amb: '#86767e', sea: '#5b7f86', walls: ['fFactory', 'fMetal', 'fBrick', 'fFactory'], ground: 'tiles', floor: '#a08d84', tint: '#e2d2ca' },
  feria: { sky: '#ffd6e6', fog: '#f0c3cf', sun: '#fff0e0', amb: '#b096b4', sea: '#5fb2cc', walls: ['fPastel', 'fPink', 'fDeco', 'fPlants'], ground: 'tiles', tint: '#ffeef4' },
  noche: { sky: '#2a2f6e', fog: '#1d2050', sun: '#8c96ff', amb: '#6a68b0', sea: '#1c2c66', walls: ['fNight', 'fViolet', 'fNight', 'fViolet'], ground: 'tiles', floor: '#8a88b8', tint: '#ffffff', night: true },
  vientos: { sky: '#e2f4ff', fog: '#cfe2ea', sun: '#ffffff', amb: '#9db0be', sea: '#6fa9bd', walls: ['fDeco', 'fPlants', 'fCream', 'fGrey'], ground: 'grass', tint: '#f0f6fa' },
  prensas: { sky: '#d6c79a', fog: '#b3a67c', sun: '#ffeab0', amb: '#8a826e', sea: '#6d8a78', walls: ['fMetal', 'fFactory', 'fGrey', 'fMetal'], ground: 'tiles', floor: '#b3a88a', tint: '#e8dfc4' },
  drones: { sky: '#ffb07a', fog: '#ee9f7e', sun: '#ffd09a', amb: '#946f96', sea: '#8a6f9c', walls: ['fGlass', 'fDeco', 'fGlass', 'fNight'], ground: 'tiles', tint: '#ffe0cc' },
  tormenta: { sky: '#6a7488', fog: '#5b6477', sun: '#c3cde6', amb: '#707a92', sea: '#3c5468', walls: ['fGrey', 'fNight', 'fBrick', 'fDeco'], ground: 'grass', tint: '#c9d2e2', night: true },
};
const RED = C('#e8322a'), GOLD = '#ffd21f', WHITE = C('#ffffff');

export class World {
  constructor(level) {
    this.level = level;
    this.theme = themeFor(THEMES[level.id], level);
    this.root = new THREE.Group();
    this.buckets = {};
    this.updaters = [];
    this.fx = [];
    const T = this.theme;
    this.lights();
    this.sky();
    this.island();
    level.boxes.forEach((b) => this.building(b));
    this.pizzeria();
    for (const k in this.buckets) {
      const mat = k === 'plain' ? vertexMat() : new THREE.MeshLambertMaterial({ map: TEX[k], vertexColors: true });
      if (T.night && /^f/.test(k)) { mat.emissiveMap = TEX[k]; mat.emissive = new THREE.Color('#6a6a7a'); }
      this.root.add(this.buckets[k].mesh(mat));
    }
    this.ramps();
    level.hazards.forEach((h) => this.hazard(h));
    this.rings = level.rings.map((r) => this.ring(r));
    this.goal = this.goalRing();
    addLandmark(this); addWeather(this);
    this.particles();
  }
  // Rampas: las flechas corren hacia donde hay que ir
  ramps() {
    if (!this.level.ramps.length) return;
    const m = new Mesher(), under = new Mesher(), w = C('#ffffff'), dark = C('#1c5560'), PARTS = 8;
    for (const r of this.level.ramps) {
      const cut = (i) => { // corte: filo, base derecha y base izquierda
        const lz = -r.half + (i / PARTS) * r.half * 2, top = ridgeAt(r, lz), full = r.y0 + ((r.y1 - r.y0) * i) / PARTS, wide = (top - full + RAMP_H) / SLOPE;
        const at = (lx, y) => { const [x, z] = toWorld(r, lx, lz); return [x, y, z]; };
        return { v: (lz + r.half) / 7, u: wide / RAMP_W, t: at(0, top), a: at(wide, full - RAMP_H), b: at(-wide, full - RAMP_H) };
      };
      for (let i = 0; i < PARTS; i++) {
        const p = cut(i), q = cut(i + 1);
        m.quad(p.a, p.t, q.t, q.a, w, [[p.u, p.v], [0, p.v], [0, q.v], [q.u, q.v]]);
        m.quad(p.t, p.b, q.b, q.t, w, [[0, p.v], [p.u, p.v], [q.u, q.v], [0, q.v]]);
        under.quad(p.b, p.a, q.a, q.b, dark);
        if (i === 0) under.tri(p.a, p.b, p.t, dark);
        if (i === PARTS - 1) under.tri(q.b, q.a, q.t, dark);
      }
    }
    const mat = new THREE.MeshLambertMaterial({ map: TEX.ramp, vertexColors: true, side: THREE.DoubleSide, emissive: '#3a4a4c', emissiveMap: TEX.ramp }), low = vertexMat(); low.side = THREE.DoubleSide;
    this.root.add(m.mesh(mat), under.mesh(low));
    this.updaters.push((t) => { TEX.ramp.offset.y = -((t * 1.6) % 1); });
  }
  b(tex) { return (this.buckets[tex] ||= new Mesher()); }
  lights() {
    const T = this.theme, sun = new THREE.DirectionalLight(T.sun, 2.1);
    sun.position.set(0.5, 1, -0.7);
    this.lamp = new THREE.DirectionalLight('#fff3dd', 0.7); // luz desde la cámara: el héroe nunca queda a contraluz
    this.root.add(sun, this.lamp, this.lamp.target, new THREE.AmbientLight(T.amb, 1.8));
    this.fog = new THREE.Fog(T.fog, 95, 330);
  }
  sky() {
    // Cilindro con el panorama de Codex y una tapa del mismo color
    const g = new THREE.SphereGeometry(420, 16, 10), tex = skyTexture();
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, color: this.theme.sky, side: THREE.BackSide, fog: false, depthWrite: false }));
    // El panorama es celeste: cuanto más color tiene el cielo del nivel, más se usa solo su claridad (si no, el naranja sale verde)
    const c = m.material.color, top = Math.max(c.r, c.g, c.b), own = Math.min(1, ((top - Math.min(c.r, c.g, c.b)) / top) * 2).toFixed(3);
    m.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `vec4 sk = texture2D(map, vMapUv); float lum = dot(sk.rgb, vec3(0.3, 0.55, 0.15)); diffuseColor.rgb *= mix(sk.rgb, vec3(0.35 + 0.75 * lum), ${own});`); };
    m.material.customProgramCacheKey = () => 'cielo' + own;
    m.renderOrder = -10; m.frustumCulled = false;
    this.skyMesh = m; this.root.add(m);
  }
  island() {
    const R = this.level.radius, T = this.theme, rng = makeRng(this.level.n * 31 + 5), SIDES = 22;
    const edge = Array.from({ length: SIDES }, () => rng.range(0.96, 1.07));
    const at = (i, k, y) => { const a = (i / SIDES) * Math.PI * 2, r = (R + k) * edge[i % SIDES]; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    const tint = C(T.tint), floor = C(T.floor || T.tint), sand = this.b('sand'), ground = this.b(T.ground), low = this.b('stone');
    const uv = (p) => [p[0] / 14, p[2] / 14];
    for (let i = 0; i < SIDES; i++) {
      // El pasto va partido en anillos para que la niebla y la luz no se estiren
      for (const [a, b] of [[-R, -R * 0.6], [-R * 0.6, -R * 0.25], [-R * 0.25, -10]]) {
        const p = [at(i, a, 0), at(i, b, 0), at(i + 1, b, 0), at(i + 1, a, 0)];
        ground.quad(...p, floor, p.map(uv));
      }
      const s = [at(i, -10, 0), at(i, 6, -1.6), at(i + 1, 6, -1.6), at(i + 1, -10, 0)];
      sand.quad(...s, tint, s.map(uv));
      const w = [at(i, 6, -1.6), at(i, 9, -5), at(i + 1, 9, -5), at(i + 1, 6, -1.6)];
      low.quad(...w, tint, w.map(uv));
    }
    // Calles en cuadrícula, a la altura de los huecos entre edificios
    const road = this.b('asphalt'), lane = this.b('plain');
    for (let g = -8; g < 8; g++) {
      const c = g * 27 + 13.5, half = Math.sqrt(Math.max(0, (R - 16) ** 2 - c * c));
      if (half < 20) continue;
      for (const flip of [0, 1]) {
        const y = 0.06 + flip * 0.03, n = Math.ceil(half / 14);
        for (let k = -n; k < n; k++) {
          const a = (k / n) * half, b = ((k + 1) / n) * half;
          const q = flip ? [[a, y, c + 3.5], [b, y, c + 3.5], [b, y, c - 3.5], [a, y, c - 3.5]] : [[c - 3.5, y, b], [c + 3.5, y, b], [c + 3.5, y, a], [c - 3.5, y, a]];
          road.quad(...q, tint, q.map(uv));
          const m = (a + b) / 2;
          if (flip) lane.quad([m - 2, y + 0.05, c + 0.2], [m + 2, y + 0.05, c + 0.2], [m + 2, y + 0.05, c - 0.2], [m - 2, y + 0.05, c - 0.2], C('#cfc8b4'));
          else lane.quad([c - 0.2, y + 0.05, m + 2], [c + 0.2, y + 0.05, m + 2], [c + 0.2, y + 0.05, m - 2], [c - 0.2, y + 0.05, m - 2], C('#cfc8b4'));
        }
      }
    }
    // Mar: dos capas que se mueven apenas
    const tex = TEX.sea.clone(); tex.repeat.set(46, 46); tex.needsUpdate = true;
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000, 20, 20), new THREE.MeshBasicMaterial({ map: tex, color: T.sea }));
    sea.rotation.x = -Math.PI / 2; sea.position.y = -1.5; this.root.add(sea);
    this.updaters.push((t) => { tex.offset.set(t * 0.03, Math.sin(t * 0.4) * 0.06); sea.position.y = -1.5 + Math.sin(t * 0.9) * 0.18; });
    // Espuma en la orilla
    const foam = new Mesher();
    for (let i = 0; i < SIDES; i++) foam.quad(at(i, 1, 0), at(i, 5.5, 0), at(i + 1, 5.5, 0), at(i + 1, 1, 0), WHITE);
    const fm = foam.mesh(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5, depthWrite: false }));
    fm.position.y = -1.05; this.root.add(fm);
    this.updaters.push((t) => { const k = 1 + Math.sin(t * 0.9) * 0.012; fm.scale.set(k, 1, k); });
    this.decor(rng);
  }
  decor(rng) {
    const { radius: R, boxes, id, goal } = this.level, m = this.b('plain');
    const free = (x, z, r) => !boxes.some((b) => Math.hypot(b.x - x, b.z - z) < Math.max(b.hx, b.hz) + r) && Math.hypot(goal.x - x, goal.z - z) > 14;
    const onRoad = (v) => Math.abs(((((v - 13.5) % 27) + 27) % 27) - 0) < 5 || Math.abs((((v - 13.5) % 27) + 27) % 27 - 27) < 5;
    const greens = id === 'tormenta' ? ['#3c5b45', '#486b4c'] : id === 'noche' ? ['#2b4a6a', '#35417a'] : this.theme.trees;
    for (let i = 0; i < 170; i++) {
      const a = rng.range(0, 6.283), r = Math.sqrt(rng.next()) * (R - 14), x = Math.sin(a) * r, z = Math.cos(a) * r;
      if (!free(x, z, 2)) continue;
      const k = rng.next();
      if (!onRoad(x) && !onRoad(z)) {
        const h = rng.range(2.2, 3.6), c = C(rng.pick(greens));
        if (['fabrica', 'prensas', 'obra'].includes(id) && k < 0.7) { m.box(x, 0.8, z, 1, 0.8, 1, a, C(rng.pick(['#8d7a5c', '#6f7a80', '#a08a5e']))); continue; }
        m.box(x, 0.6, z, 0.2, 0.6, 0.2, 0, C('#76553c'));
        const s = new Mesher(); s.loft([[1, 0.3, 0.3, x, z, c], [1.7, 1.5, 1.5, x, z, c], [h, 1.2, 1.2, x, z, c], [h + 0.9, 0.2, 0.2, x, z, c]], 5, a);
        for (const f of ['p', 'n', 'c', 'u']) for (const v of s[f]) m[f].push(v);
      } else if (k < 0.5) {
        // Auto estacionado
        const side = onRoad(x), yaw = side ? 0 : Math.PI / 2, c = C(rng.pick(['#8aa0a8', '#a8937c', '#7d8c78', '#b5aeb8']));
        m.box(x, 0.65, z, 0.95, 0.4, 2.1, yaw, c); m.box(x, 1.25, z, 0.8, 0.32, 1.1, yaw, C('#3a4654'), 0, 'sides top', c);
      }
    }
    // Palmeras y muelle en la playa
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, 6.283), r = R - 5 + rng.range(-3, 2), x = Math.sin(a) * r, z = Math.cos(a) * r, c = C(greens[0]);
      if (!free(x, z, 3)) continue;
      m.box(x, 1.7, z, 0.18, 2.2, 0.18, a, C('#8a6a48'));
      for (let k = 0; k < 5; k++) {
        const b = a + k * 1.257, dx = Math.sin(b), dz = Math.cos(b), px = dz * 0.5, pz = -dx * 0.5;
        m.tri([x - px, 3.9, z - pz], [x + dx * 2.6, 3.1, z + dz * 2.6], [x + px, 3.9, z + pz], c); m.tri([x + px, 3.9, z + pz], [x + dx * 2.6, 3.1, z + dz * 2.6], [x - px, 3.9, z - pz], c);
      }
    }
    // Barquitos: el mar no puede quedar pelado
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, 6.283), r = R + rng.range(26, 80), x = Math.sin(a) * r, z = Math.cos(a) * r;
      m.box(x, -0.9, z, 1.2, 0.7, 3, a, C('#8f5f45')); m.box(x, 0.2, z, 0.9, 0.5, 1, a, C('#e8dfcc'));
      m.tri([x, 0.7, z], [x + Math.sin(a) * 2, 0.9, z + Math.cos(a) * 2], [x, 5.5, z], C('#f3ead6')); m.tri([x, 5.5, z], [x + Math.sin(a) * 2, 0.9, z + Math.cos(a) * 2], [x, 0.7, z], C('#f3ead6'));
    }
  }
  building(b) {
    const T = this.theme, tint = C(T.tint), [x, y, z] = [b.x, b.y, b.z];
    const put = (tex, tile, top = T.roof || 'roof') => {
      this.b(tex).box(x, y, z, b.hx, b.hy, b.hz, b.yaw, tint, tile, 'sides');
      this.b(top).box(x, y, z, b.hx, b.hy, b.hz, b.yaw, tint, 12, y - b.hy > 0.5 ? 'top bottom' : 'top');
    };
    switch (b.tex) {
      case 'pizzeria': return;
      case 'tower': return put(T.walls[1], 11);
      case 'stone': return put('stone', 6, 'stone');
      case 'mill': {
        const m = this.b('stone'); m.loft([[0, 3.2, 3.2, 0, 0, tint], [b.hy * 2, 2, 2, 0, 0, tint]], 8);
        // loft arma en el origen: lo corro a su lugar
        for (let i = m.p.length - loftVerts(8, 2) * 3; i < m.p.length; i += 3) { m.p[i] += x; m.p[i + 2] += z; }
        const r = this.b('plain'), s = r.p.length;
        r.loft([[b.hy * 2, 2.6, 2.6, 0, 0, C('#a8553f')], [b.hy * 2 + 3, 0.2, 0.2, 0, 0, C('#a8553f')]], 8);
        for (let i = s; i < r.p.length; i += 3) { r.p[i] += x; r.p[i + 2] += z; }
        return;
      }
      case 'chimney': {
        const s0 = this.b('fBrick').p.length;
        this.b('fBrick').box(x, y, z, b.hx, b.hy, b.hz, b.yaw, tint, 5, 'sides');
        this.b('hazard').box(x, b.hy * 2 - 0.5, z, b.hx + 0.25, 0.6, b.hz + 0.25, b.yaw, WHITE, 1.6, 'sides top bottom');
        return s0;
      }
      case 'crane': {
        const m = this.b('plain'), c = C('#d99a2b');
        for (const [a, d] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.box(x + a * 0.9, y, z + d * 0.9, 0.2, b.hy, 0.2, 0, c);
        for (let h = 1; h < b.hy * 2; h += 2.4) m.box(x, h, z, 1, 0.12, 1, 0, c);
        return;
      }
      case 'pylon': this.b('steel').box(x, y, z, b.hx, b.hy, b.hz, b.yaw, tint, 3, 'sides top'); this.b('hazard').box(x, 1.2, z, b.hx + 0.15, 1.2, b.hz + 0.15, b.yaw, WHITE, 2.6, 'sides top'); return;
      case 'steel': return put('steel', 5, 'steel');
      case 'fan': return put('steel', 5, 'steel');
      default: {
        const tex = T.walls[+b.tex[1]];
        put(tex, 11);
        // Remate de azotea: que no todas las cajas se vean iguales
        const k = Math.abs(Math.sin(x * 12.9 + z * 78.2)), m = this.b('plain'), top = b.hy * 2;
        if (tex === 'fPastel' || tex === 'fPink') {
          const c = T.roof ? C('#eef4fa') : C('#a86a58').multiply(tint), h = 3.2, w = b.hx + 0.6, d = b.hz + 0.6;
          m.quad([x - w, top, z + d], [x + w, top, z + d], [x + w, top + h, z], [x - w, top + h, z], c);
          m.quad([x + w, top, z - d], [x - w, top, z - d], [x - w, top + h, z], [x + w, top + h, z], c);
          m.tri([x + w, top, z + d], [x + w, top, z - d], [x + w, top + h, z], C('#d9c4ae').multiply(tint)); m.tri([x - w, top, z - d], [x - w, top, z + d], [x - w, top + h, z], C('#d9c4ae').multiply(tint));
        } else if (k > 0.55) { m.loft([[0, 1.4, 1.4, 0, 0, C('#8a6f58')], [2.4, 1.4, 1.4, 0, 0, C('#8a6f58')], [3.4, 0.1, 0.1, 0, 0, C('#6f5a4c')]], 7); shift(m, loftVerts(7, 3), x + b.hx * 0.4, top + 0.4, z - b.hz * 0.3); }
        else { m.box(x - b.hx * 0.3, top + 0.8, z, 1.6, 0.8, 1.2, 0, C('#a9a49c').multiply(tint)); if (k > 0.25) m.box(x + b.hx * 0.5, top + 2.2, z + 1, 0.07, 2.2, 0.07, 0, C('#6a6a70')); }
      }
    }
  }
  pizzeria() {
    const g = this.level.goal, b = this.level.boxes.find((v) => v.tex === 'pizzeria'), m = this.b('plain');
    this.b('fBrick').box(b.x, b.y, b.z, b.hx, b.hy, b.hz, b.yaw, WHITE, 8, 'sides'); this.b('roof').box(b.x, b.y, b.z, b.hx, b.hy, b.hz, b.yaw, WHITE, 9, 'top');
    const face = (tex, lx, y, lz, hw, hh, mat) => {
      const [x, z] = toWorld({ x: b.x, z: b.z, yaw: b.yaw }, lx, lz), q = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, hh * 2), mat || new THREE.MeshLambertMaterial({ map: TEX[tex], side: THREE.DoubleSide }));
      q.position.set(x, y, z); q.rotation.y = b.yaw + Math.PI; this.root.add(q); return q;
    };
    face('shop', 0, 3.2, -b.hz - 0.08, 7, 3.2);
    const aw = face('awning', 0, 7, -b.hz - 1.3, 8.6, 1.7); aw.rotation.order = 'YXZ'; aw.rotation.x = -0.85;
    // Pizza gigante en el techo: se ve desde cualquier punto de la isla
    const big = pizzaMesh(6.5); big.position.set(b.x, 17.5, b.z); big.rotation.order = 'YXZ'; big.rotation.set(Math.PI / 2, b.yaw + Math.PI, 0); this.root.add(big);
    m.box(b.x, 11, b.z, 0.4, 1.4, 0.4, 0, C('#6a6a70'));
    this.updaters.push((t) => { big.rotation.y = t * 0.7; });
    this.shop = { x: b.x, z: b.z };
    // Vereda de entrega
    const [px, pz] = toWorld(g, 0, 3); this.b('tiles').box(px, 0.1, pz, 9, 0.12, 6, g.yaw, WHITE, 6, 'top sides');
  }
  ring(r) {
    const g = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: GOLD, fog: false });
    const torus = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.38, 5, 14), mat);
    const pizza = pizzaMesh(1.9); pizza.rotation.x = -Math.PI / 2 + 0.2;
    const spin = new THREE.Group(); spin.add(pizza);
    g.add(torus, spin); g.rotation.y = r.yaw;
    if (r.hang) { const m = new Mesher(); m.box(0, RING_R + 1.6, 0, 0.06, 1.4, 0.06, 0, C('#6a5a4a')); g.add(m.mesh(vertexMat())); const bal = this.balloonMesh(2.4); bal.position.y = RING_R + 5.4; g.add(bal); }
    let bird = null;
    if (r.orbit) { bird = this.pigeon(); bird.position.y = RING_R + 1.1; g.add(bird); }
    this.root.add(g);
    return { g, torus, spin, mat, r, bird, gone: 0 };
  }
  goalRing() {
    const o = this.level.goal, g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: GOLD, fog: false });
    g.add(new THREE.Mesh(new THREE.TorusGeometry(RING_R + 1.2, 0.5, 5, 14), mat));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 3.6, 90, 8, 1, true), new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    beam.position.y = 45; g.add(beam);
    g.position.set(o.x, o.y, o.z); g.rotation.y = o.yaw; g.visible = false; this.root.add(g);
    return { g, mat };
  }
  pigeon() {
    const g = new THREE.Group(), m = new Mesher(), a = C('#7d8794'), b = C('#a4adb8'), n = C('#4f7a72');
    m.loft([[-2.4, 0.5, 0.1, 0, 0, a], [-1.2, 0.8, 0.65, 0, 0, b], [0.6, 0.9, 0.8, 0, 0, b], [1.6, 0.5, 0.5, 0, 0.1, n], [2.2, 0.45, 0.45, 0, 0.4, n], [2.6, 0.2, 0.2, 0, 0.5, n], [3.1, 0.05, 0.05, 0, 0.3, C('#e0a040')]], 6);
    const body = m.mesh(vertexMat()); body.rotation.x = Math.PI / 2; g.add(body);
    const wing = (s) => { const w = new Mesher(); w.quad([0, 0, 1], [s * 4, 0.2, 0.2], [s * 3.6, 0.2, -1.2], [0, 0, -1], a); w.quad([0, 0, -1], [s * 3.6, 0.2, -1.2], [s * 4, 0.2, 0.2], [0, 0, 1], a); const q = w.mesh(vertexMat()); q.position.set(s * 0.6, 0.4, 0); g.add(q); return q; };
    g.userData.wings = [wing(1), wing(-1)];
    return g;
  }
  balloonMesh(r) {
    const g = new THREE.Group();
    const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), new THREE.MeshLambertMaterial({ map: TEX.balloon, flatShading: true })); s.scale.y = 1.12; g.add(s);
    return g;
  }
  add(obj) { this.root.add(obj); return obj; }
  hazard(h) {
    const redMat = new THREE.MeshBasicMaterial({ color: '#ff3b2f' });
    switch (h.type) {
      case Hazard.CRANE: {
        const g = this.add(new THREE.Group()), m = new Mesher(), c = C('#f0a92c');
        for (const s of [-1, 1]) { m.box(s * 0.7, -0.7, h.len / 2 - 3, 0.16, 0.16, h.len / 2 + 3, 0, c); }
        m.box(0, 0.8, h.len / 2 - 3, 0.2, 0.2, h.len / 2 + 3, 0, c);
        for (let z = -5; z < h.len; z += 2) m.box(0, 0, z, 0.75, 0.8, 0.09, 0, c);
        m.box(0, -1, -5, 1.4, 1.2, 1.4, 0, C('#6c6f76')); m.box(0, 1.6, 0, 0.9, 1.4, 0.9, 0, c);
        m.box(0, 0, h.len - 1.2, 1.05, 1.05, 1.3, 0, RED);
        if (h.ball) m.box(0, -h.ball / 2, h.len - 1.5, 0.08, h.ball / 2, 0.08, 0, C('#333333'));
        g.add(m.mesh(vertexMat())); g.position.set(h.x, h.y, h.z);
        if (h.ball) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(2, 1), new THREE.MeshLambertMaterial({ color: '#c93a30', flatShading: true })); b.position.set(0, -h.ball, h.len - 1.5); g.add(b); }
        this.updaters.push((t) => { g.rotation.y = craneAngle(h, t); });
        break;
      }
      case Hazard.WINDMILL: {
        const g = this.add(new THREE.Group()); g.position.set(h.x, h.y, h.z); g.rotation.order = 'YXZ'; g.rotation.y = h.yaw;
        const blades = [];
        for (let i = 0; i < h.blades; i++) {
          const m = new Mesher(); m.box(h.len / 2, 0, 0, h.len / 2, 0.22, 0.22, 0, C('#8a6a48'));
          m.box(h.len * 0.56, 0.75, 0, h.len * 0.4, 0.85, 0.1, 0, C('#f6ecd6')); m.box(h.len - 0.9, 0.75, 0, 0.9, 0.95, 0.16, 0, RED);
          const b = m.mesh(vertexMat()); g.add(b); blades.push(b);
        }
        const hub = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3, 0), redMat); g.add(hub);
        // El eje local x de la malla apunta a la izquierda del rumbo: por eso el ángulo va espejado
        this.updaters.push((t) => blades.forEach((b, i) => { b.rotation.z = Math.PI - bladeAngle(h, t, i); }));
        break;
      }
      case Hazard.FIRE: {
        const mats = [new THREE.MeshBasicMaterial({ color: '#ff4a1c' }), new THREE.MeshBasicMaterial({ color: '#ffb02a' })];
        h.spots.forEach((s, i) => {
          const [x, z] = toWorld(h, s[0], s[1]), g = this.add(new THREE.Group()); g.position.set(x, h.y, z);
          const fl = new Mesher(), H = h.height, cy = C('#ffd84a'), co = C('#ff9a24'), cr = C('#ff4a1c'), cd = C('#c92a16');
          fl.loft([[0, 0.9, 0.9, 0, 0, cy], [H * 0.2, 1.7, 1.5, 0.2, 0, cy], [H * 0.42, 1.2, 1.4, -0.3, 0.1, co], [H * 0.66, 1.7, 1.4, 0.25, -0.1, cr], [H * 0.86, 1.1, 1.1, -0.2, 0.2, cr], [H, 0.2, 0.2, 0.3, 0, cd]], 6);
          const out = fl.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
          const pilot = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 5), mats[1]); pilot.position.y = 1;
          g.add(out, pilot);
          this.updaters.push((t) => { const p = pulse(h, t, i), f = 1 + Math.sin(t * 41 + i) * 0.12; out.visible = p.on; out.scale.set(f, 1, f); out.rotation.y = Math.floor(t * 14) * 1.3; pilot.visible = !p.on; pilot.scale.setScalar(0.35 + p.warn * 1.1 * f); });
        });
        break;
      }
      case Hazard.BALLOON: {
        const g = this.add(this.balloonMesh(h.r)), m = new Mesher();
        m.box(0, -h.r - 2, 0, 0.9, 0.7, 0.9, 0, C('#9a6a42')); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) m.box(a * 0.8, -h.r - 0.6, b * 0.8, 0.06, 1, 0.06, 0, C('#5a4636'));
        const flag = new Mesher(); flag.loft([[-0.5, h.r + 0.2, h.r + 0.2, 0, 0, RED], [0.5, h.r + 0.2, h.r + 0.2, 0, 0, RED]], 8);
        g.add(m.mesh(vertexMat()), flag.mesh(redMat));
        this.updaters.push((t) => { const p = balloonPos(h, t); g.position.set(p[0], p[1], p[2]); g.rotation.y = t * 0.3; });
        break;
      }
      case Hazard.LASER: {
        const on = new THREE.MeshBasicMaterial({ color: '#ff2a3a', fog: false }), off = new THREE.MeshBasicMaterial({ color: '#ff2a3a', transparent: true, opacity: 0.25, depthWrite: false });
        const beams = h.offsets.map(() => { const b = this.add(new THREE.Mesh(new THREE.BoxGeometry(h.half * 2, 0.5, 0.5), on)); b.position.set(h.x, h.y, h.z); b.rotation.y = h.yaw; return b; });
        this.updaters.push((t) => beams.forEach((b, i) => {
          b.position.y = laserY(h, t, i);
          const p = h.duty >= 1 ? { on: true, warn: 1 } : pulse(h, t, i), k = p.on ? 1 + Math.sin(t * 60) * 0.2 : 0.16;
          b.material = p.on ? on : off; b.visible = p.on || p.warn > 0; b.scale.set(1, k, k);
        }));
        break;
      }
      case Hazard.WIND: {
        // Rayas de aire que muestran para dónde empuja
        const r = rightOf(h.yaw), s = Math.sign(h.push), n = 26, geo = new THREE.BoxGeometry(3.4, 0.12, 0.12), mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75, depthWrite: false });
        const mesh = this.add(new THREE.InstancedMesh(geo, mat, n)), rng = makeRng(Math.round(h.x * 7 + h.z)), o = new THREE.Object3D(); mesh.frustumCulled = false;
        const seeds = Array.from({ length: n }, () => [rng.next(), rng.range(-1, 1), rng.range(-1, 1), rng.range(0.7, 1.3)]);
        this.updaters.push((t) => {
          seeds.forEach((q, i) => { const k = (q[0] + t * 0.8 * q[3]) % 1, lx = s * (k * 2 - 1) * h.width, lz = q[2] * h.half, [x, z] = toWorld(h, lx, lz); o.position.set(x, h.y + q[1] * h.tall * 0.8 + Math.sin(k * 9 + i) * 0.4, z); o.rotation.y = h.yaw; o.scale.setScalar(Math.sin(k * Math.PI)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); });
          mesh.instanceMatrix.needsUpdate = true;
        });
        if (h.fanSide) {
          const [x, z] = toWorld(h, h.fanSide * 11.7, 0), f = this.add(new THREE.Mesh(new THREE.CircleGeometry(4, 10), new THREE.MeshLambertMaterial({ map: TEX.fan, side: THREE.DoubleSide })));
          f.position.set(x, h.y, z); f.rotation.order = 'YXZ'; f.rotation.y = h.yaw + Math.PI / 2; this.updaters.push((t) => { f.rotation.z = t * 11; });
        }
        break;
      }
      case Hazard.PRESS: {
        const make = () => { const g = this.add(new THREE.Group()), a = new Mesher(), b = new Mesher(); a.box(0, 0, 0, h.hx, h.hy, h.hz, 0, WHITE, 4); b.box(0, 0, 0, h.hx + 0.06, 1.3, h.hz + 0.06, 0, WHITE, 2.6, 'sides'); g.add(a.mesh(new THREE.MeshLambertMaterial({ map: TEX.steel, vertexColors: true })), b.mesh(new THREE.MeshBasicMaterial({ map: TEX.hazard }))); g.rotation.y = h.yaw; return g; };
        const A = [make(), make()];
        this.updaters.push((t) => { const gap = pressGap(h, t); [-1, 1].forEach((s, i) => { const [x, z] = toWorld(h, s * (gap + h.hx), 0); A[i].position.set(x, h.y, z); }); });
        break;
      }
      case Hazard.DRONES: {
        const list = Array.from({ length: h.count }, () => {
          const g = this.add(new THREE.Group()), m = new Mesher(), k = C('#3a3f4a');
          m.box(0, 0, 0, 0.6, 0.35, 0.6, 0, k); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { m.box(a * 0.7, 0.2, b * 0.7, 0.42, 0.05, 0.42, 0.78, C('#8d96a6')); }
          g.add(m.mesh(vertexMat())); const eye = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.3, 1.35), redMat); g.add(eye); return g;
        });
        this.updaters.push((t) => list.forEach((g, i) => { const p = dronePos(h, t, i); g.position.set(p[0], p[1], p[2]); g.rotation.y = h.yaw + Math.sin(t * 2 + i) * 0.3; g.scale.setScalar(1.25); }));
        break;
      }
      case Hazard.STORM: {
        const bolt = new THREE.MeshBasicMaterial({ color: '#fff27a', fog: false }), warnMat = new THREE.MeshBasicMaterial({ color: '#ff3b2f', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
        h.spots.forEach((s, i) => {
          const [x, z] = toWorld(h, s[0], s[1]), cl = new Mesher(), dark = C('#4c5266'), d2 = C('#5e6680');
          for (const [a, b, c, r] of [[0, 0, 0, 3], [2.6, -0.3, 0.6, 2.2], [-2.6, -0.2, -0.4, 2.3], [0.4, 0.8, 2, 2]]) { const n = cl.p.length; cl.loft([[-r * 0.5, r * 0.6, r * 0.6, 0, 0, dark], [0, r, r, 0, 0, d2], [r * 0.6, r * 0.6, r * 0.6, 0, 0, d2]], 7); for (let q = n; q < cl.p.length; q += 3) { cl.p[q] += a; cl.p[q + 1] += b; cl.p[q + 2] += c; } }
          const cloud = this.add(cl.mesh(vertexMat())); cloud.position.set(x, h.y + 1.5, z);
          const z1 = new Mesher(); let px = 0; const N = 7;
          for (let k = 0; k < N; k++) { const nx = k === N - 1 ? 0 : (k % 2 ? 1 : -1) * 1.1, y0 = h.y * (1 - k / N), y1 = h.y * (1 - (k + 1) / N); for (const f of [1, -1]) { const q = [[px - 0.5, y0, 0], [nx - 0.5, y1, 0], [nx + 0.5, y1, 0], [px + 0.5, y0, 0]]; z1.quad(...(f > 0 ? q : q.reverse()), WHITE); const e = [[0, y0, px - 0.5], [0, y1, nx - 0.5], [0, y1, nx + 0.5], [0, y0, px + 0.5]]; z1.quad(...(f > 0 ? e : e.reverse()), WHITE); } px = nx; }
          const b = this.add(z1.mesh(bolt)); b.position.set(x, 0, z);
          const w = this.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, h.y, 6, 1, true), warnMat)); w.position.set(x, h.y / 2, z);
          this.updaters.push((t) => { const p = pulse(h, t, i); b.visible = p.on && Math.sin(t * 70) > -0.6; b.rotation.y = Math.floor(t * 14); w.visible = !p.on && p.warn > 0; w.scale.set(p.warn, 1, p.warn); cloud.position.y = h.y + 1.5 + Math.sin(t + i) * 0.3; });
        });
        break;
      }
    }
  }
  particles() {
    // Chispas para pizza, choque y papelitos
    const n = 170;
    this.pMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.3, 0.3, 0.06), new THREE.MeshBasicMaterial({ color: '#ffffff' }), n);
    this.pMesh.frustumCulled = false; this.pList = Array.from({ length: n }, () => ({ life: 0 })); this.pAt = 0; this.pO = new THREE.Object3D();
    for (let i = 0; i < n; i++) this.pMesh.setColorAt(i, WHITE);
    this.root.add(this.pMesh);
  }
  burst(x, y, z, colors, count, speed, life = 0.8, vx = 0, vz = 0) {
    for (let i = 0; i < count; i++) {
      const k = this.pAt++ % this.pList.length, a = Math.random() * 6.283, b = Math.random() * 2 - 0.6;
      this.pList[k] = { x, y, z, vx: Math.sin(a) * speed * Math.random() + vx, vy: b * speed * 0.7, vz: Math.cos(a) * speed * Math.random() + vz, life, max: life };
      this.pMesh.setColorAt(k, C(colors[i % colors.length]));
    }
    this.pMesh.instanceColor.needsUpdate = true;
  }
  update(t, dt, sim, cam) {
    for (const f of this.updaters) f(t);
    this.weatherTick?.(t, cam);
    this.lamp.position.copy(cam.position); cam.getWorldDirection(this.lamp.target.position).add(cam.position);
    this.skyMesh.position.copy(cam.position);
    this.skyMesh.position.y *= 0.6;
    const next = sim ? sim.next : -2, p = [0, 0, 0];
    this.rings.forEach((q, i) => {
      if (sim?.got[i]) {
        q.gone += dt * 5;
        q.g.visible = q.gone < 1;
        q.torus.scale.setScalar(1 + q.gone * 0.9); q.spin.visible = false; if (q.bird) q.bird.position.y += dt * 14;
        return;
      }
      q.gone = 0; q.g.visible = true; q.spin.visible = true; q.torus.scale.setScalar(1);
      ringPos(q.r, t, p); q.g.position.set(p[0], p[1], p[2]);
      if (q.r.orbit) { q.g.rotation.y = q.r.orbit.phase + t * q.r.orbit.speed + (q.r.orbit.speed > 0 ? Math.PI / 2 : -Math.PI / 2); const f = Math.sin(t * 9) * 0.7; q.bird.userData.wings[0].rotation.z = f; q.bird.userData.wings[1].rotation.z = -f; }
      q.spin.rotation.y = Math.sin(t * 2.4) * 0.7; // se hamaca: de canto no se ve
      const on = i === next;
      // El próximo late en amarillo; los demás quedan apagados pero visibles
      q.mat.color.set(on ? (Math.sin(t * 8) > 0 ? '#fff08a' : GOLD) : '#c99a3a');
      if (on) { // cuanto más cerca, más late
        const d = sim ? Math.hypot(p[0] - sim.x, p[1] - sim.y, p[2] - sim.z) : 99, c = Math.max(0, 1 - d / 45);
        q.torus.scale.setScalar(1 + Math.sin(t * 8) * (0.035 + c * 0.05) + c * 0.06);
      }
    });
    this.goal.g.visible = next === -1 && sim.phase !== 'done'; // al entregar se va: taparía al héroe
    if (next === -1) this.goal.mat.color.set(Math.sin(t * 8) > 0 ? '#fff08a' : GOLD);
    let live = false;
    for (let i = 0; i < this.pList.length; i++) {
      if (this.pList[i].off) continue;
      live = true;
      const q = this.pList[i], o = this.pO;
      if (q.life > 0) { q.life -= dt; q.vy -= 12 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; o.position.set(q.x, q.y, q.z); o.rotation.set(q.life * 9, q.life * 7, i); o.scale.setScalar(Math.max(0, q.life / q.max)); } else { o.scale.setScalar(0); q.off = true; }
      o.updateMatrix(); this.pMesh.setMatrixAt(i, o.matrix);
    }
    this.pMesh.visible = live; if (live) this.pMesh.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    const keep = new Set(Object.values(TEX));
    this.root.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) { if (m.map && !keep.has(m.map)) m.map.dispose(); m.dispose(); } });
  }
}
// Vértices que agrega un loft: paredes + dos tapas
const loftVerts = (sides, rings) => (rings - 1) * sides * 6 + (sides - 2) * 6;
function shift(m, n, x, y, z) { for (let i = m.p.length - n * 3; i < m.p.length; i += 3) { m.p[i] += x; m.p[i + 1] += y; m.p[i + 2] += z; } }
