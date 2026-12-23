// Rampas para deslizarse, como en los mapas de surf: un techo a dos aguas que flota sobre el camino.
// Nunca lastiman. Mientras el héroe está pegado a una cara, gana velocidad.
import { toWorld, rightOf, frontOf, touches, Hazard } from './hazards.js';

export const SLOPE = 1.2;          // inclinación de las caras (unos 50 grados)
export const RAMP_H = 6;           // alto
export const RAMP_W = RAMP_H / SLOPE;
const NOSE = 8;                    // la entrada sube de a poco: se la encara de frente sin golpearse
const LEN = Math.hypot(1, SLOPE);

// Alto del filo a lo largo de la rampa; lz va de -half a half
export function ridgeAt(r, lz) {
  const k = Math.min(1, Math.max(0, (lz + r.half) / NOSE));
  return r.y0 + ((r.y1 - r.y0) * (lz + r.half)) / (2 * r.half) - (1 - k) * (1 - k) * (RAMP_H - 1);
}
const baseAt = (r, lz) => r.y0 + ((r.y1 - r.y0) * (lz + r.half)) / (2 * r.half) - RAMP_H;

// ¿Dónde está el punto respecto de la rampa? null si está lejos. dist = metros hasta la cara, side = de qué lado
export function onRamp(r, x, y, z, reach) {
  const dx = x - r.x, dz = z - r.z;
  if (dx * dx + dz * dz > (r.half + 8) ** 2) return null;
  const rt = rightOf(r.yaw), f = frontOf(r.yaw), lx = dx * rt[0] + dz * rt[1], lz = dx * f[0] + dz * f[1];
  if (Math.abs(lz) > r.half || Math.abs(lx) > RAMP_W + reach) return null;
  const side = lx < 0 ? -1 : 1, dist = (y - ridgeAt(r, lz) + SLOPE * Math.abs(lx)) / LEN;
  if (dist > reach) return null;
  const base = baseAt(r, lz);
  if (y < base - reach) return null;
  // Normal de la cara en el mundo: hacia afuera y hacia arriba
  const n = (SLOPE / LEN) * side;
  return { r, dist, side, base, under: y < base, nx: rt[0] * n, ny: 1 / LEN, nz: rt[1] * n };
}

// Pone rampas en los tramos con lugar libre. Usa su propio azar: el resto del nivel queda igual que antes.
export function addRamps(level, spots, start, rng) {
  const out = [];
  for (let k = 0; k < spots.length; k++) {
    const a = k ? spots[k - 1] : start, b = spots[k], dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz);
    let found = null;
    for (const size of [40, 34, 28, 22, 17]) {
      for (let end = len - 12; end - size >= 12 && !found; end -= 2) {
        const c = end - size / 2, at = (s) => a.y + ((b.y - a.y) * s) / len + 1.2;
        const r = { x: a.x + (dx * c) / len, z: a.z + (dz * c) / len, yaw, half: size / 2, y0: at(end - size), y1: at(end) };
        if (Math.min(r.y0, r.y1) - RAMP_H > 1.5 && isFree(level, r)) found = r;
      }
      if (found) break;
    }
    if (found) out.push(found);
  }
  // Como mucho dos de cada tres tramos: el resto del vuelo tiene que respirar
  const max = Math.max(2, Math.round(spots.length * 0.66));
  while (out.length > max) out.splice(1 + Math.floor(rng.next() * (out.length - 1)), 1);
  return out;
}
function isFree(level, r) {
  for (let lz = -r.half - 6; lz <= r.half + 10; lz += 3) {
    const k = Math.max(-r.half, Math.min(r.half, lz)), top = r.y0 + ((r.y1 - r.y0) * (k + r.half)) / (2 * r.half);
    for (const lx of [-RAMP_W - 2, -RAMP_W / 2, 0, RAMP_W / 2, RAMP_W + 2]) {
      const [x, z] = toWorld(r, lx, lz);
      for (const y of [top - RAMP_H, top - RAMP_H / 2, top + 1]) for (const b of level.boxes) if (touches(b, x, y, z, 2.2)) return false;
      for (const h of level.hazards) if (h.type !== Hazard.WIND && Math.hypot(h.x - x, h.z - z) < h.reach) return false;
      for (const q of level.rings) if (q.orbit && Math.hypot(q.orbit.x - x, q.orbit.z - z) < q.orbit.rad + 5) return false;
    }
  }
  return true;
}
