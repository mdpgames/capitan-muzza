// Motor del vuelo, sin gráficos. Paso fijo de 1/60 para que siempre dé lo mismo.
import { hazardShapes, touches, Hazard, toWorld, rightOf } from './hazards.js';
import { onRamp } from './ramps.js';

export const STEP = 1 / 60;
export const HERO_R = 0.8;
export const RING_R = 4;       // radio del anillo dibujado
export const GRAB_R = 4.3;     // un poco más generoso que el dibujo
export const LIVES = 3;
const MIN_Y = 1.7;
const TURN = 1.55;             // giro máximo, rad/s
const MAX_PITCH = 0.9;
const CELL = 20;
// Impulso: velocidad extra que se gana y se conserva, como en el surf de Counter-Strike
const RAMP_GAIN = 22;          // m/s que suma cada segundo pegado a una rampa
const DIVE_GAIN = 16;          // volando hacia abajo (por el seno del ángulo)
const CLIMB_LOSS = 14;         // volando hacia arriba
const DRAG = 0.05;             // lo que se pierde solo, por segundo
const GRIP = 0.8;              // cuánto acompaña el giro a la velocidad: a fondo la curva se abre, pero poco
const SCRUB = 0.5;             // lo que se pierde en una curva a fondo, por segundo
export const MAX_BOOST = 0.9;  // tope: 90 % más que la velocidad del nivel
const GRACE = 0.9;             // a esta distancia de la cara todavía cuenta como pegado
const REWIND = 84;             // cuadros que retrocede al chocar (1,4 s)

export const Phase = Object.freeze({ FLY: 'fly', CRASH: 'crash', DONE: 'done', LOST: 'lost' });
export const Ev = Object.freeze({ PIZZA: 'pizza', CRASH: 'crash', ALL: 'all', DONE: 'done', LOST: 'lost', TURN: 'turn', RAMP: 'ramp' });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function ringPos(ring, t, out = [0, 0, 0]) {
  out[0] = ring.x; out[1] = ring.y; out[2] = ring.z;
  if (ring.orbit) {
    const a = ring.orbit.phase + t * ring.orbit.speed;
    out[0] = ring.orbit.x + Math.sin(a) * ring.orbit.rad;
    out[2] = ring.orbit.z + Math.cos(a) * ring.orbit.rad;
    out[1] += Math.sin(t * 0.8) * 2;
  } else if (ring.bob) out[1] += Math.sin(ring.bob.phase + t * ring.bob.speed) * ring.bob.amp;
  return out;
}

function buildGrid(boxes) {
  const grid = new Map();
  boxes.forEach((b) => {
    const rad = Math.hypot(b.hx, b.hz) + HERO_R;
    for (let i = Math.floor((b.x - rad) / CELL); i <= Math.floor((b.x + rad) / CELL); i++)
      for (let j = Math.floor((b.z - rad) / CELL); j <= Math.floor((b.z + rad) / CELL); j++) {
        const key = i * 1000 + j;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(b);
      }
  });
  return grid;
}

export class Sim {
  constructor(level, { endless = false, momentum = true } = {}) {
    this.level = level;
    this.momentum = momentum; // sin impulso se mide el tiempo de referencia de las estrellas
    this.boost = 0;           // m/s por encima de la velocidad del nivel
    this.surf = 0;            // lado de la rampa a la que está pegado: -1, 1 o 0
    this.surfT = 0;           // segundos seguidos en la rampa
    this.endless = endless;   // en la carrera con un amigo no se pierden vidas
    this.grid = level.grid || (level.grid = buildGrid(level.boxes));
    const s = level.start;
    this.x = s.x; this.y = s.y; this.z = s.z; this.yaw = s.yaw; this.pitch = 0;
    this.sx = 0; this.sy = 0;
    this.t = 0;
    this.lives = LIVES;
    this.got = level.rings.map(() => false);
    this.count = 0;
    this.phase = Phase.FLY;
    this.safe = 0;            // segundos de protección después de chocar
    this.crashT = 0;
    this.crashes = 0;
    this.turning = false;
    this.windX = 0; this.windY = 0; this.windZ = 0;
    this.hist = [];
    this.track = [];          // recorrido para la sombra, 10 por segundo
    this.tick = 0;
    this.events = [];
    this.tmp = [0, 0, 0];
    this.shapes = [];
  }
  // Próximo anillo en el orden del recorrido; -1 = ya toca ir a la pizzería
  get next() { return this.got.indexOf(false); }
  target(t = this.t) {
    const i = this.next;
    return i < 0 ? [this.level.goal.x, this.level.goal.y, this.level.goal.z] : ringPos(this.level.rings[i], t);
  }
  get speed() { return this.level.speed + this.boost; }
  // Velocidad que se gana o se pierde según cómo se vuela
  momentumStep(dt) {
    const s = Math.sin(this.pitch);
    let gain = s < 0 ? -s * DIVE_GAIN : -s * CLIMB_LOSS;
    if (this.surf) gain = RAMP_GAIN;
    this.boost += (gain - this.boost * (DRAG + SCRUB * this.sx * this.sx * (this.surf ? 0 : 1))) * dt;
    this.boost = clamp(this.boost, 0, this.level.speed * MAX_BOOST);
  }
  // Deja al héroe pegado a la cara de la rampa. Recibe y devuelve la posición siguiente.
  slide(p, dt) {
    let hit = null;
    for (const r of this.level.ramps) if ((hit = onRamp(r, p[0], p[1], p[2], HERO_R + GRACE))) break;
    if (hit && (hit.under || this.y < hit.base)) { // viene por abajo: el fondo es un techo, no una cara
      p[1] = Math.min(p[1], hit.base - HERO_R); hit = null;
    }
    if (!hit) { this.surf = 0; this.surfT = 0; return; }
    if (!this.surf) this.events.push({ type: Ev.RAMP });
    this.surf = hit.side; this.surfT += dt;
    // Adentro: sale por la cara. Apenas afuera: la rampa lo atrae.
    const push = hit.dist < HERO_R ? Math.min(0.8, HERO_R - hit.dist) : -Math.min(hit.dist - HERO_R, 3 * dt);
    p[0] += hit.nx * push; p[1] += hit.ny * push; p[2] += hit.nz * push;
    // La gravedad lo resbala hacia abajo: para quedarse hay que doblar hacia la rampa
    const h = Math.hypot(hit.nx, hit.nz), fall = 3 * dt;
    p[0] += (hit.nx / h) * hit.ny * fall; p[2] += (hit.nz / h) * hit.ny * fall; p[1] -= h * fall;
    // Y lo acomoda a lo largo, para el lado en que ya iba
    let d = wrap(hit.r.yaw - this.yaw);
    if (Math.abs(d) > Math.PI / 2) d = wrap(d + Math.PI);
    if (Math.abs(d) < 1.2) this.yaw += d * 1.8 * dt;
  }
  // ¿Está rozando algo? Solo mira, no cambia nada
  near(m) { return !!(this.hitStatic(this.x, this.y, this.z, HERO_R + m) || this.hitHazard(this.x, this.y, this.z, this.t, HERO_R + m)); }
  hitStatic(x, y, z, r = HERO_R) {
    const list = this.grid.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL));
    if (list) for (const b of list) if (touches(b, x, y, z, r)) return b;
    return null;
  }
  hitHazard(x, y, z, t, r = HERO_R) {
    for (const h of this.level.hazards) {
      const dx = x - h.x, dz = z - h.z;
      if (dx * dx + dz * dz > h.reach * h.reach) continue;
      this.shapes.length = 0;
      hazardShapes(h, t, this.shapes);
      for (const s of this.shapes) if (touches(s, x, y, z, r)) return h;
    }
    return null;
  }
  step(ix, iy) {
    if (this.phase === Phase.DONE || this.phase === Phase.LOST) return;
    const dt = STEP;
    this.t += dt;
    if (this.tick % 6 === 0) this.record();
    this.tick++;
    if (this.phase === Phase.CRASH) return this.stepCrash(dt);
    if (this.safe > 0) this.safe -= dt;

    // Suaviza el dedo, nada más: la respuesta tiene que ser inmediata
    this.sx += (clamp(ix, -1, 1) - this.sx) * 0.2;
    this.sy += (clamp(iy, -1, 1) - this.sy) * 0.2;
    const limit = this.level.radius + 38;
    const dist = Math.hypot(this.x, this.z);
    if (!this.turning && dist > limit) { this.turning = true; this.events.push({ type: Ev.TURN }); }
    if (this.turning) {
      // Borde del mapa: gira solo hasta mirar la isla
      const d = wrap(Math.atan2(-this.x, -this.z) - this.yaw);
      this.yaw += clamp(d, -2.4 * dt, 2.4 * dt);
      this.sx = -Math.sign(d) * Math.min(1, Math.abs(d) * 2);
      if (Math.abs(d) < 0.15) this.turning = false;
    } else this.yaw -= this.sx * (0.55 + 0.45 * Math.abs(this.sx)) * TURN * (1 + (GRIP * this.boost) / this.level.speed) * dt;

    // Posición del joystick = ángulo de subida: al soltarlo vuelve a volar derecho
    let want = this.sy * MAX_PITCH;
    want = Math.min(want, clamp((this.level.ceil - this.y) * 0.12, -0.3, MAX_PITCH));
    want = Math.max(want, clamp((MIN_Y - this.y) * 0.16, -MAX_PITCH, 0));
    this.pitch += (want - this.pitch) * Math.min(1, dt * 6.5);

    this.applyWind(dt);
    if (this.momentum) this.momentumStep(dt);
    const v = this.speed, cp = Math.cos(this.pitch);
    let vx = Math.sin(this.yaw) * cp * v + this.windX;
    let vy = Math.sin(this.pitch) * v + this.windY;
    let vz = Math.cos(this.yaw) * cp * v + this.windZ;

    // Ayuda chica para embocar: arrima al centro si ya vas bien encaminado
    const tg = this.target();
    const dx = tg[0] - this.x, dy = tg[1] - this.y, dz = tg[2] - this.z, d = Math.hypot(dx, dy, dz);
    if (d < 22 && d > 1) {
      const sp = Math.hypot(vx, vy, vz), along = (dx * vx + dy * vy + dz * vz) / sp;
      if (along > d * 0.86) {
        const k = 1.6 / Math.max(3, d) * 3;
        vx += (dx - (vx / sp) * along) * k; vy += (dy - (vy / sp) * along) * k; vz += (dz - (vz / sp) * along) * k;
      }
    }
    let nx = this.x + vx * dt, ny = Math.max(MIN_Y, this.y + vy * dt), nz = this.z + vz * dt;
    if (this.momentum) { const p = this.tmp; p[0] = nx; p[1] = ny; p[2] = nz; this.slide(p, dt); nx = p[0]; ny = Math.max(MIN_Y, p[1]); nz = p[2]; }

    const wall = this.hitStatic(nx, ny, nz);
    if (wall || (this.safe <= 0 && this.hitHazard(nx, ny, nz, this.t))) {
      if (this.safe > 0) {
        // Protegido: no pierde otra vida, pero la pared sigue siendo pared
        if (!this.hitStatic(this.x, ny, nz)) nx = this.x;
        else if (!this.hitStatic(nx, ny, this.z)) nz = this.z;
        else { nx = this.x; nz = this.z; ny = Math.min(this.level.ceil, this.y + v * 0.6 * dt); if (this.hitStatic(nx, ny, nz)) ny = this.y; }
      } else return this.crash();
    }
    this.x = nx; this.y = ny; this.z = nz;
    this.hist.push(nx, ny, nz, this.yaw, this.pitch);
    if (this.hist.length > REWIND * 5) this.hist.splice(0, 5);
    this.collect();
  }
  applyWind(dt) {
    let wx = 0, wy = 0, wz = 0;
    for (const h of this.level.hazards) {
      if (h.type !== Hazard.WIND) continue;
      const px = this.x - h.x, pz = this.z - h.z;
      if (px * px + pz * pz > h.reach * h.reach) continue;
      const r = rightOf(h.yaw), lx = px * r[0] + pz * r[1], lz = px * Math.sin(h.yaw) + pz * Math.cos(h.yaw);
      if (Math.abs(lz) > h.half || Math.abs(lx) > h.width || Math.abs(this.y - h.y) > h.tall) continue;
      wx += r[0] * h.push; wz += r[1] * h.push; wy += h.up || 0;
    }
    const k = Math.min(1, dt * 5);
    this.windX += (wx - this.windX) * k; this.windY += (wy - this.windY) * k; this.windZ += (wz - this.windZ) * k;
  }
  crash() {
    this.crashes++;
    if (!this.endless) this.lives--;
    this.phase = Phase.CRASH;
    this.crashT = 0;
    this.boost = 0; this.surf = 0; this.surfT = 0;   // chocar cuesta todo el impulso
    this.events.push({ type: Ev.CRASH });
  }
  stepCrash(dt) {
    // Rebobina el propio camino: siempre termina en un lugar libre
    this.crashT += dt;
    if (this.lives <= 0) {
      this.y = Math.max(MIN_Y, this.y - 14 * dt * this.crashT);
      if (this.crashT > 1.1) { this.phase = Phase.LOST; this.events.push({ type: Ev.LOST }); }
      return;
    }
    if (this.crashT < 0.18) return;
    for (let i = 0; i < 2 && this.hist.length >= 10; i++) this.hist.splice(-5, 5);
    const h = this.hist, n = h.length - 5;
    if (n >= 0) { this.x = h[n]; this.y = h[n + 1]; this.z = h[n + 2]; this.yaw = h[n + 3]; this.pitch = h[n + 4]; }
    if (this.crashT > 0.88) {
      this.phase = Phase.FLY; this.safe = 1.5; this.sx = this.sy = 0; this.pitch = 0;
      this.windX = this.windY = this.windZ = 0;
    }
  }
  collect() {
    const { rings, goal } = this.level;
    for (let i = 0; i < rings.length; i++) {
      if (this.got[i]) continue;
      const p = ringPos(rings[i], this.t, this.tmp);
      if (Math.hypot(p[0] - this.x, p[1] - this.y, p[2] - this.z) < GRAB_R) {
        this.got[i] = true; this.count++;
        this.events.push({ type: Ev.PIZZA, i, count: this.count });
        if (this.count === rings.length) this.events.push({ type: Ev.ALL });
      }
    }
    if (this.count === rings.length && Math.hypot(goal.x - this.x, goal.y - this.y, goal.z - this.z) < GRAB_R + 1.5) {
      this.phase = Phase.DONE;
      this.record();
      this.events.push({ type: Ev.DONE });
    }
  }
  record() {
    this.track.push(Math.round(this.x * 10), Math.round(this.y * 10), Math.round(this.z * 10), Math.round(wrap(this.yaw) * 100), Math.round(this.pitch * 100));
  }
}

// Segundos hasta que la pizza se enfría
export const coldAt = (level) => level.par * 2.6;
// Calor de la pizza: 1 recién salida, 0 helada. Fría igual se entrega, pero suma menos.
export const heatAt = (level, t) => clamp(1 - t / coldAt(level), 0, 1);
export const STAR_HEAT = [0.2, 0.42];
export function result(sim) {
  const heat = heatAt(sim.level, sim.t);
  const stars = heat >= STAR_HEAT[1] ? 3 : heat >= STAR_HEAT[0] ? 2 : 1;
  return { stars, heat, time: sim.t, points: sim.count * 100 + Math.round(heat * 1000) + sim.lives * 150 };
}

// Posición de una sombra grabada en el segundo t
export function trackAt(track, t) {
  const n = track.length / 5;
  if (!n) return null;
  const f = Math.max(0, Math.min(n - 1, t * 10)), i = Math.min(n - 1, Math.floor(f)), j = Math.min(n - 1, i + 1), k = f - i;
  const a = i * 5, b = j * 5, mix = (o, q) => (track[a + o] + (track[b + o] - track[a + o]) * k) / q;
  const ya = track[a + 3] / 100, yb = track[b + 3] / 100;
  return { x: mix(0, 10), y: mix(1, 10), z: mix(2, 10), yaw: ya + wrap(yb - ya) * k, pitch: mix(4, 100), end: t * 10 >= n - 1 };
}

export const trackTime = (track) => (track.length / 5 - 1) / 10;
// Una sombra vieja sirve solo si termina en la pizzería de este nivel (por si el nivel se rediseñó)
export function trackFits(level, track) {
  if (!Array.isArray(track) || track.length < 50) return false;
  const p = trackAt(track, 1e6), g = level.goal;
  return Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z) < GRAB_R + 4;
}
// En qué segundo agarró cada pizza, de la primera a la última
export function pizzaTimes(level, track) {
  const end = trackTime(track), got = level.rings.map(() => 0), out = [], q = [0, 0, 0];
  for (let t = 0; t <= end + 0.01; t += 0.05) {
    const p = trackAt(track, t);
    level.rings.forEach((r, i) => { if (got[i]) return; ringPos(r, t, q); if (Math.hypot(q[0] - p.x, q[1] - p.y, q[2] - p.z) < GRAB_R + 0.5) { got[i] = 1; out.push(t); } });
  }
  return out;
}
