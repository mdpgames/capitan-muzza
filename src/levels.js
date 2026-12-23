// Los 100 niveles. 10 islas de 10: cada isla estrena una mecánica y sigue
// enseñar → complicar → dar vuelta → demostrar (Hayashida, 2012).
import { makeRng } from './rng.js';
import { Hazard, toWorld, frontOf, rightOf } from './hazards.js';
import { wrap } from './sim.js';
import { addRamps } from './ramps.js';
import PARS from './pars.json';

export const LEVELS = 100;
export const Piece = Object.freeze({
  OPEN: 'open', HOLE: 'hole', ARCH: 'arch', SLALOM: 'slalom', CRANE: 'crane', WINDMILL: 'windmill', FIRE: 'fire',
  BALLOON: 'balloon', LASER: 'laser', WIND: 'wind', PIGEON: 'pigeon', PRESS: 'press', DRONES: 'drones', STORM: 'storm',
});
const P = Piece;
// main = la mecánica que se estrena en la isla
export const ISLANDS = [
  { id: 'barrio', main: [P.HOLE, P.ARCH] },
  { id: 'obra', main: [P.CRANE] },
  { id: 'molinos', main: [P.WINDMILL] },
  { id: 'fabrica', main: [P.FIRE] },
  { id: 'feria', main: [P.BALLOON] },
  { id: 'noche', main: [P.LASER] },
  { id: 'vientos', main: [P.WIND, P.PIGEON] },
  { id: 'prensas', main: [P.PRESS] },
  { id: 'drones', main: [P.DRONES] },
  { id: 'tormenta', main: [P.STORM] },
];
// Mecánicas que se pueden sumar delante de otra pieza
const OVERLAYS = [P.FIRE, P.BALLOON, P.LASER, P.WIND, P.DRONES, P.STORM];

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Coloca una pieza alrededor de un anillo. o = {x, z, yaw}, y = altura del anillo.
function buildPiece(kind, o, y, d, twist, rng, out) {
  const ring = { x: o.x, y, z: o.z, yaw: o.yaw, kind };
  const box = (lx, cy, lz, hx, hy, hz, tex) => {
    const [x, z] = toWorld(o, lx, lz);
    out.boxes.push({ k: 'box', x, y: cy, z, hx, hy, hz, yaw: o.yaw, tex });
  };
  const haz = (type, lx, lz, props, reach) => {
    const [x, z] = toWorld(o, lx, lz);
    out.hazards.push({ type, x, z, yaw: o.yaw, y, phase: rng.range(0, 6), reach, ...props });
  };
  switch (kind) {
    case P.HOLE: {
      // Edificio con un agujero: se pasa por adentro
      const hw = 6.4 - d * 1.2, hh = 6 - d * 0.9, deep = 4 + d * 4 + (twist ? 3 : 0), side = 5, top = y + hh + rng.range(5, 10);
      box(-hw - side, top / 2, 0, side, top / 2, deep, 'tower');
      box(hw + side, top / 2, 0, side, top / 2, deep, 'tower');
      box(0, (top + y + hh) / 2, 0, hw, (top - y - hh) / 2, deep, 'tower');
      if (y - hh > 1) box(0, (y - hh) / 2, 0, hw, (y - hh) / 2, deep, 'tower');
      break;
    }
    case P.ARCH: {
      const hw = 7.5 - d * 1.2, up = y + 5.8;
      box(-hw - 2, (up + 3) / 2, 0, 2, (up + 3) / 2, 3, 'stone');
      box(hw + 2, (up + 3) / 2, 0, 2, (up + 3) / 2, 3, 'stone');
      box(0, up + 1.5, 0, hw, 1.5, 3, 'stone');
      if (twist) box(rng.sign() * hw * 0.6, y, -17, 2.4, y, 2.4, 'stone');
      break;
    }
    case P.SLALOM: {
      const s = rng.sign();
      box(s * 4.5, (y + 9) / 2, -24, 2.6, (y + 9) / 2, 2.6, 'stone');
      box(-s * 6.5, (y + 9) / 2, -9, 2.6, (y + 9) / 2, 2.6, 'stone');
      if (twist) box(s * 6.5, (y + 9) / 2, 5, 2.6, (y + 9) / 2, 2.6, 'stone');
      break;
    }
    case P.CRANE: {
      const s = rng.sign();
      box(s * 15, (y + 7) / 2, 0, 1.2, (y + 7) / 2, 1.2, 'crane');
      haz(Hazard.CRANE, s * 15, 0, { y: y + (twist ? 5 : 0), len: 21, speed: rng.sign() * (0.6 + d * 0.55), ball: twist ? 5 : 0 }, 27);
      break;
    }
    case P.WINDMILL: {
      const s = rng.sign(), hub = y + (twist ? 3 : 1);
      box(s * 9.5, hub / 2, 4, 2.6, hub / 2, 2.6, 'mill');
      haz(Hazard.WINDMILL, s * 9.5, 0, { y: hub, blades: twist ? 4 : 3, len: 15, speed: rng.sign() * (0.5 + d * 0.5) }, 19);
      break;
    }
    case P.FIRE: {
      const spots = twist ? [[0, -12], [0, -2], [0, 8]] : [[0, -6]];
      if (d > 0.45) spots.push([-6, -6], [6, -6]);
      const base = Math.max(3, y - 9);
      spots.forEach(([lx, lz]) => box(lx, base / 2, lz, 1.6, base / 2, 1.6, 'chimney'));
      haz(Hazard.FIRE, 0, 0, { y: base, height: y - base + 7, spots, period: 3.6 - d * 0.6, duty: 0.33, step: twist ? 0.5 : 0 }, 20);
      break;
    }
    case P.BALLOON: {
      haz(Hazard.BALLOON, 0, -13, { r: 4, amp: 13, period: 8 - d * 2.5 }, 22);
      if (twist) haz(Hazard.BALLOON, 0, 11, { r: 4, amp: 11, period: 7 - d * 2, lift: 4 }, 22);
      ring.bob = { amp: 2.5 + d * 2.5, speed: 0.9, phase: rng.range(0, 6) };
      ring.hang = true;
      break;
    }
    case P.LASER: {
      for (const s of [-1, 1]) box(s * 10, (y + 9) / 2, -5, 1.3, (y + 9) / 2, 1.3, 'pylon');
      if (twist) haz(Hazard.LASER, 0, -5, { half: 9, offsets: [-3.6, 3.6], duty: 1, period: 1, step: 0, sweep: 3, sweepPeriod: 5 - d }, 14);
      else haz(Hazard.LASER, 0, -5, { half: 9, offsets: d > 0.6 ? [-4, -1.3, 1.3, 4] : [-3, 0, 3], duty: 0.42, period: 3.2 - d * 0.5, step: 0 }, 14);
      break;
    }
    case P.WIND: {
      const s = rng.sign();
      box(-s * 14, y / 2 + 1, -14, 2, y / 2 + 3, 5, 'fan');
      haz(Hazard.WIND, 0, -14, { push: s * (8 + d * 6), up: 0, half: 6, width: 14, tall: 8, fanSide: -s }, 20);
      if (twist) {
        const hw = 6.4;
        box(-hw - 2, (y + 9) / 2, 0, 2, (y + 9) / 2, 2, 'stone');
        box(hw + 2, (y + 9) / 2, 0, 2, (y + 9) / 2, 2, 'stone');
      }
      break;
    }
    case P.PIGEON:
      // La paloma se lleva la pizza volando en círculos: hay que alcanzarla
      ring.orbit = { x: o.x, z: o.z, rad: 15, speed: (rng.sign() * (8 + d * 4)) / 15, phase: rng.range(0, 6) };
      break;
    case P.PRESS: {
      const open = 6.5;
      haz(Hazard.PRESS, 0, 0, { hx: 4, hy: 6, hz: twist ? 5 : 3, open, period: 5 - d }, 17);
      box(0, y + 8, 0, 15, 1.4, 3.4, 'steel');
      for (const s of [-1, 1]) box(s * 16.4, (y + 9.4) / 2, 0, 1.4, (y + 9.4) / 2, 3.4, 'steel');
      break;
    }
    case P.DRONES:
      haz(Hazard.DRONES, 0, -3, { count: 3 + Math.round(d * 2), radius: 5.6, breath: 2, breathSpeed: 1.3, speed: rng.sign() * (0.9 + d * 0.5) }, 13);
      if (twist) haz(Hazard.DRONES, 0, -15, { count: 3, radius: 5.4, breath: 1.6, breathSpeed: 1, speed: rng.sign() * 0.9 }, 13);
      break;
    case P.STORM: {
      const spots = twist ? [[-4, -12], [4, -12], [0, 0]] : [[0, -7]];
      haz(Hazard.STORM, 0, 0, { y: y + 15, spots, period: 3.8 - d * 0.6, duty: 0.24, step: twist ? 1.1 : 0 }, 18);
      break;
    }
  }
  return ring;
}

function buildOverlay(kind, o, y, d, rng, out) {
  const [x, z] = toWorld(o, 0, -30);
  const add = (type, props, reach) => out.hazards.push({ type, x, z, yaw: o.yaw, y, phase: rng.range(0, 6), reach, ...props });
  if (kind === P.FIRE) {
    const base = Math.max(3, y - 9);
    out.boxes.push({ k: 'box', x, y: base / 2, z, hx: 1.6, hy: base / 2, hz: 1.6, yaw: o.yaw, tex: 'chimney' });
    add(Hazard.FIRE, { y: base, height: y - base + 7, spots: [[0, 0]], period: 3.4, duty: 0.4, step: 0 }, 8);
  } else if (kind === P.BALLOON) add(Hazard.BALLOON, { r: 4, amp: 12, period: 7 }, 20);
  else if (kind === P.LASER) {
    for (const s of [-1, 1]) {
      const [bx, bz] = toWorld({ x, z, yaw: o.yaw }, s * 9, 0);
      out.boxes.push({ k: 'box', x: bx, y: (y + 7) / 2, z: bz, hx: 1.3, hy: (y + 7) / 2, hz: 1.3, yaw: o.yaw, tex: 'pylon' });
    }
    add(Hazard.LASER, { half: 8, offsets: [-2, 2], duty: 0.4, period: 3.2, step: 0 }, 13);
  } else if (kind === P.WIND) add(Hazard.WIND, { push: rng.sign() * 8, up: 0, half: 5, width: 11, tall: 8, fanSide: 0 }, 16);
  else if (kind === P.DRONES) add(Hazard.DRONES, { count: 3, radius: 4.6, breath: 1.6, breathSpeed: 1.2, speed: 1 }, 12);
  else if (kind === P.STORM) add(Hazard.STORM, { y: y + 15, spots: [[0, 0]], period: 3.6, duty: 0.24, step: 0 }, 8);
}

// La primera isla es una muestra: cada nivel trae su propia gracia, en versión fácil.
const EARLY = [
  [P.OPEN, P.OPEN, P.HOLE, P.OPEN],
  [P.ARCH, P.OPEN, P.ARCH, P.ARCH],
  [P.OPEN, P.PIGEON, P.HOLE, P.PIGEON],
  [P.BALLOON, P.SLALOM, P.BALLOON, P.OPEN],
  [P.CRANE, P.OPEN, P.CRANE, P.ARCH, P.HOLE],
  [P.WINDMILL, P.OPEN, P.WINDMILL, P.PIGEON, P.WINDMILL],
  [P.WIND, P.HOLE, P.WIND, P.OPEN, P.BALLOON],
  [P.PIGEON, P.SLALOM, P.PIGEON, P.ARCH, P.PIGEON],
  [P.HOLE, P.CRANE, P.HOLE, P.SLALOM, P.HOLE, P.ARCH],
  [P.WINDMILL, P.PIGEON, P.CRANE, P.BALLOON, P.WIND, P.ARCH, P.HOLE],
];
// Densidad y altura de la ciudad en cada uno
const EARLY_CITY = [[0.5, 1], [0.32, 0.5], [0.72, 1.3], [0.42, 0.7], [0.7, 1.9], [0.3, 0.6], [0.6, 1.3], [0.55, 0.8], [0.35, 1.1], [0.75, 2]];
function choosePieces(n, rng) {
  if (n < 10) return EARLY[n].map((kind) => ({ kind, twist: n === 8 && kind === P.HOLE, overlay: null }));
  const isl = Math.floor(n / 10), i = n % 10, { main } = ISLANDS[isl];
  const known = [P.OPEN, P.SLALOM];
  for (let k = 0; k < isl; k++) known.push(...ISLANDS[k].main);
  const count = Math.min(14, 4 + Math.floor(n / 10) + Math.floor(i / 3));
  const list = [];
  for (let k = 0; k < count; k++) {
    const useMain = i === 0 ? k % 2 === 0 || isl > 0 : rng.next() < (i < 4 ? 0.6 : 0.5);
    let kind = useMain ? main[(k + i) % main.length] : rng.pick(known);
    const twist = i >= 4 && rng.next() < 0.35 + i * 0.05;
    const canStack = isl > 0 && i >= 7 && kind !== P.PIGEON && k > 0;
    const pool = OVERLAYS.filter((v) => v !== kind && (known.includes(v) || main.includes(v)));
    const overlay = canStack && pool.length && rng.next() < 0.45 ? rng.pick(pool) : null;
    list.push({ kind, twist, overlay });
  }
  // La mecánica nueva aparece siempre al menos una vez
  if (n > 0 && !list.some((p) => main.includes(p.kind))) list[count - 1].kind = main[0];
  return list;
}

function makeLayout(n, attempt) {
  const rng = makeRng(9176 + n * 7919 + attempt * 104729);
  const isl = Math.floor(n / 10), d = n / (LEVELS - 1);
  const pieces = choosePieces(n, rng);
  const radius = 92 + pieces.length * 9;
  const out = { boxes: [], hazards: [] };
  const start = { x: 0, z: -radius - 14, y: 14, yaw: 0 };
  const spots = [];
  let px = start.x, pz = start.z, head = 0, py = start.y;
  // Recorrido encadenado: cada anillo queda más o menos adelante del anterior
  for (let k = 0; k <= pieces.length; k++) {
    let best = null;
    for (let tries = 0; tries < 260; tries++) {
      const loose = tries / 260;
      const turn = rng.range(-1, 1) * (0.55 + loose * 1.5), len = rng.range(k ? 56 : 48, k ? 82 : 60);
      const yaw = head + turn, x = px + Math.sin(yaw) * len, z = pz + Math.cos(yaw) * len;
      if (Math.hypot(x, z) > radius - 24) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 48 - loose * 6)) continue;
      // Que el tramo no atraviese otra pieza ya puesta
      const cross = spots.slice(0, -1).some((s) => segDist(s.x, s.z, px, pz, x, z) < 21 - loose * 5);
      if (cross) continue;
      best = { x, z, yaw }; break;
    }
    if (!best) return null;
    let y = Math.max(9, Math.min(12 + 12 * Math.min(1, 0.3 + d), py + rng.range(-7, 7)));
    if (k === pieces.length) y = 6;
    spots.push({ ...best, y });
    px = best.x; pz = best.z; py = y; head = best.yaw;
  }
  const rings = pieces.map((p, k) => {
    const s = spots[k];
    const ring = buildPiece(p.kind, s, s.y, d, p.twist, rng, out);
    if (p.overlay) buildOverlay(p.overlay, s, s.y, d, rng, out);
    return ring;
  });
  const g = spots[pieces.length];
  const goal = { x: g.x, y: g.y, z: g.z, yaw: g.yaw };
  { // Pizzería: atrás del punto de entrega, con la puerta mirando al que llega
    const [bx, bz] = toWorld(g, 0, 15);
    out.boxes.push({ k: 'box', x: bx, y: 5, z: bz, hx: 9, hy: 5, hz: 6, yaw: g.yaw, tex: 'pizzeria' });
    goal.shop = { x: bx, z: bz };
  }
  addCity(n, d, isl, radius, spots, start, rng, out);
  const level = { n, island: isl, id: ISLANDS[isl].id, radius, ceil: 70, speed: 21 + d * 6, start, rings, goal, boxes: out.boxes, hazards: out.hazards, pieces, par: 40 };
  level.ramps = addRamps(level, spots, start, makeRng(n * 6151 + attempt * 389 + 77));
  return level;
}

function segDist(x, z, ax, az, bx, bz) {
  const vx = bx - ax, vz = bz - az, k = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(x - ax - vx * k, z - az - vz * k);
}

function addCity(n, d, isl, radius, spots, start, rng, out) {
  const pitch = 27, texes = ['f0', 'f1', 'f2', 'f3'];
  const [ed, eh] = EARLY_CITY[n] || [0, 1];
  const dense = ed || [0.6, 0.55, 0.3, 0.5, 0.4, 0.72, 0.45, 0.6, 0.72, 0.62][isl];
  const tallest = (16 + d * 26) * eh;
  for (let gx = -8; gx <= 8; gx++) for (let gz = -8; gz <= 8; gz++) {
    const x = gx * pitch, z = gz * pitch, dc = Math.hypot(x, z);
    if (dc > radius - 16 || rng.next() > dense) continue;
    const w = rng.range(5.5, 8.5), dep = rng.range(5.5, 8.5);
    let h = rng.range(6, 11) + tallest * rng.next() * (1 - (dc / radius) * 0.6);
    let ok = true;
    for (let k = 0; k < spots.length && ok; k++) {
      const s = spots[k], a = k ? spots[k - 1] : start;
      if (Math.hypot(s.x - x, s.z - z) < 31) ok = false;
      // Sobre el camino entre anillos solo casas bajas al principio; después estorban de verdad
      const near = segDist(x, z, a.x, a.z, s.x, s.z);
      if (near < 14) {
        const room = Math.min(a.y, s.y) - 7;
        if (Math.hypot(a.x - x, a.z - z) < 34 || Math.hypot(s.x - x, s.z - z) < 48 || n < 4 || rng.next() > 0.25 + d * 0.5) h = Math.min(h, room);
      }
    }
    if (!ok || h < 4) continue;
    out.boxes.push({ k: 'box', x, y: h / 2, z, hx: w, hy: h / 2, hz: dep, yaw: 0, tex: rng.pick(texes), city: true });
  }
}

const cache = new Map();
export function getLevel(n) {
  if (!cache.has(n)) {
    const info = PARS[n] || { a: 0, par: 40 };
    let level = null;
    // info.a = intento que el piloto automático pudo terminar (herramientas/validar.mjs)
    for (let a = info.a; !level; a++) level = makeLayout(n, a);
    level.par = info.par;
    if (cache.size > 3) cache.clear();
    cache.set(n, level);
  }
  return cache.get(n);
}
export { makeLayout };
