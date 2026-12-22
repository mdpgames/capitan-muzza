// Obstáculos que se mueven. Su posición sale solo del tiempo (sin estado):
// así la sombra y la carrera con un amigo ven exactamente lo mismo.
// Formas: cap = cápsula, sph = esfera, box = caja girada en el eje vertical.
export const Hazard = Object.freeze({
  CRANE: 'crane', WINDMILL: 'windmill', FIRE: 'fire', BALLOON: 'balloon', LASER: 'laser',
  WIND: 'wind', PRESS: 'press', DRONES: 'drones', STORM: 'storm',
});

const TAU = Math.PI * 2;

// Ejes locales: derecha y adelante para un rumbo dado
export const rightOf = (yaw) => [-Math.cos(yaw), Math.sin(yaw)];
export const frontOf = (yaw) => [Math.sin(yaw), Math.cos(yaw)];
export function toWorld(o, lx, lz) {
  const r = rightOf(o.yaw), f = frontOf(o.yaw);
  return [o.x + r[0] * lx + f[0] * lz, o.z + r[1] * lx + f[1] * lz];
}

// Ciclo prendido/apagado. warn va de 0 a 1 justo antes de prenderse.
export function pulse(h, t, i = 0) {
  const p = ((((t + h.phase + i * h.step) % h.period) + h.period) % h.period) / h.period;
  const on = p < h.duty;
  const warn = on ? 1 : Math.max(0, (p - 0.72) / 0.28);
  return { on, warn, p };
}

export function craneAngle(h, t) { return h.phase + t * h.speed; }
export function bladeAngle(h, t, i) { return h.phase + t * h.speed + (i / h.blades) * TAU; }
export function balloonPos(h, t) {
  const s = Math.sin(h.phase + (t * TAU) / h.period);
  const [x, z] = toWorld(h, s * h.amp, 0);
  return [x, h.y + (h.lift || 0) * Math.cos(h.phase + (t * TAU) / h.period), z];
}
export function laserY(h, t, i) {
  return h.y + h.offsets[i] + (h.sweep ? Math.sin(h.phase + (t * TAU) / h.sweepPeriod) * h.sweep : 0);
}
// Separación de cada bloque de la prensa: queda abierta más tiempo que cerrada
export function pressGap(h, t) {
  const p = ((((t + h.phase) % h.period) + h.period) % h.period) / h.period;
  let k; // 1 = abierta, 0 = cerrada
  if (p < 0.62) k = 1;
  else if (p < 0.74) k = 1 - (p - 0.62) / 0.12;
  else if (p < 0.82) k = 0;
  else k = (p - 0.82) / 0.18;
  return h.open * k;
}
export function dronePos(h, t, i) {
  const a = h.phase + t * h.speed + (i / h.count) * TAU;
  const rad = h.radius + h.breath * Math.sin(t * h.breathSpeed);
  const [x, z] = toWorld(h, Math.cos(a) * rad, 0);
  return [x, h.y + Math.sin(a) * rad, z];
}

export function hazardShapes(h, t, out) {
  switch (h.type) {
    case Hazard.CRANE: {
      const a = craneAngle(h, t), dx = Math.sin(a), dz = Math.cos(a);
      out.push({ k: 'cap', ax: h.x - dx * 6, ay: h.y, az: h.z - dz * 6, bx: h.x + dx * h.len, by: h.y, bz: h.z + dz * h.len, r: 1 });
      if (h.ball) {
        const bx = h.x + dx * (h.len - 1.5), bz = h.z + dz * (h.len - 1.5);
        out.push({ k: 'sph', x: bx, y: h.y - h.ball, z: bz, r: 2 });
      }
      break;
    }
    case Hazard.WINDMILL:
      for (let i = 0; i < h.blades; i++) {
        const a = bladeAngle(h, t, i);
        const [bx, bz] = toWorld(h, Math.cos(a) * h.len, 0);
        out.push({ k: 'cap', ax: h.x, ay: h.y, az: h.z, bx, by: h.y + Math.sin(a) * h.len, bz, r: 0.9 });
      }
      break;
    case Hazard.FIRE:
      for (let i = 0; i < h.spots.length; i++) {
        if (!pulse(h, t, i).on) continue;
        const [x, z] = toWorld(h, h.spots[i][0], h.spots[i][1]);
        out.push({ k: 'cap', ax: x, ay: h.y, az: z, bx: x, by: h.y + h.height, bz: z, r: 1.5 });
      }
      break;
    case Hazard.BALLOON: {
      const [x, y, z] = balloonPos(h, t);
      out.push({ k: 'sph', x, y, z, r: h.r }, { k: 'sph', x, y: y - h.r - 1.8, z, r: 1 });
      break;
    }
    case Hazard.LASER:
      for (let i = 0; i < h.offsets.length; i++) {
        if (h.duty < 1 && !pulse(h, t, i).on) continue;
        const y = laserY(h, t, i), a = toWorld(h, -h.half, 0), b = toWorld(h, h.half, 0);
        out.push({ k: 'cap', ax: a[0], ay: y, az: a[1], bx: b[0], by: y, bz: b[1], r: 0.25 });
      }
      break;
    case Hazard.PRESS: {
      const g = pressGap(h, t);
      for (const s of [-1, 1]) {
        const [x, z] = toWorld(h, s * (g + h.hx), 0);
        out.push({ k: 'box', x, y: h.y, z, hx: h.hx, hy: h.hy, hz: h.hz, yaw: h.yaw });
      }
      break;
    }
    case Hazard.DRONES:
      for (let i = 0; i < h.count; i++) {
        const [x, y, z] = dronePos(h, t, i);
        out.push({ k: 'sph', x, y, z, r: 0.95 });
      }
      break;
    case Hazard.STORM:
      for (let i = 0; i < h.spots.length; i++) {
        if (!pulse(h, t, i).on) continue;
        const [x, z] = toWorld(h, h.spots[i][0], h.spots[i][1]);
        out.push({ k: 'cap', ax: x, ay: 0, az: z, bx: x, by: h.y, bz: z, r: 1.5 });
      }
      break;
  }
}

export function touches(s, x, y, z, r) {
  if (s.k === 'sph') {
    const dx = x - s.x, dy = y - s.y, dz = z - s.z, rr = r + s.r;
    return dx * dx + dy * dy + dz * dz < rr * rr;
  }
  if (s.k === 'cap') {
    const vx = s.bx - s.ax, vy = s.by - s.ay, vz = s.bz - s.az;
    const wx = x - s.ax, wy = y - s.ay, wz = z - s.az;
    const k = Math.max(0, Math.min(1, (wx * vx + wy * vy + wz * vz) / (vx * vx + vy * vy + vz * vz)));
    const dx = wx - vx * k, dy = wy - vy * k, dz = wz - vz * k, rr = r + s.r;
    return dx * dx + dy * dy + dz * dz < rr * rr;
  }
  const c = Math.cos(s.yaw), n = Math.sin(s.yaw), px = x - s.x, pz = z - s.z;
  const lx = -c * px + n * pz, lz = n * px + c * pz, ly = y - s.y;
  const dx = Math.max(0, Math.abs(lx) - s.hx), dy = Math.max(0, Math.abs(ly) - s.hy), dz = Math.max(0, Math.abs(lz) - s.hz);
  return dx * dx + dy * dy + dz * dz < r * r;
}
