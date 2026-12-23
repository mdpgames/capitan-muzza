// Piloto automático: prueba varias posiciones del joystick, simula un ratito cada una y elige la mejor.
import { Sim, Phase, wrap, ringPos, STEP } from '../src/sim.js';
import { frontOf } from '../src/hazards.js';

const CH = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8], [-0.8, -0.8], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]];
const home = (s, a) => {
  const dx = a[0] - s.x, dy = a[1] - s.y, dz = a[2] - s.z, d = Math.hypot(dx, dz);
  const e = wrap(Math.atan2(dx, dz) - s.yaw);
  return [Math.max(-1, Math.min(1, -e * 2.2)), Math.max(-1, Math.min(1, Math.atan2(dy, d) / 0.9))];
};
function clone(s) {
  const c = Object.create(Sim.prototype);
  Object.assign(c, s);
  c.got = s.got.slice(); c.hist = s.hist.slice(-10); c.track = []; c.events = []; c.tmp = [0, 0, 0]; c.shapes = [];
  return c;
}
// Devuelve una función que mira el motor y contesta la posición del joystick
// surf: cuánto le importa juntar impulso con roces y picadas (0 = solo llegar)
export function makePilot(level, { surf = 0 } = {}) {
  let entry = true, last = -2, input = [0, 0], at = -9;
  return (sim) => {
    const fast = sim.speed / level.speed; // más rápido vuela, más seguido decide
    if (sim.tick - at >= 9 / fast && sim.phase === Phase.FLY) {
      at = sim.tick;
      const i = sim.next, r = i < 0 ? level.goal : level.rings[i];
      if (i !== last) { last = i; entry = true; }
      const p = i < 0 ? [r.x, r.y, r.z] : ringPos(r, sim.t);
      const f = frontOf(r.yaw), along = (sim.x - p[0]) * f[0] + (sim.z - p[2]) * f[1];
      const side = Math.abs((sim.x - p[0]) * f[1] - (sim.z - p[2]) * f[0]);
      let aim;
      if (r.orbit) {
        const dist = Math.hypot(p[0] - sim.x, p[2] - sim.z);
        aim = ringPos(r, sim.t + Math.min(2.5, dist / sim.speed));
      } else {
        const e = [p[0] - f[0] * 32, p[1], p[2] - f[1] * 32];
        if (entry && (Math.hypot(e[0] - sim.x, e[2] - sim.z) < 9 || (along > -45 && along < -14 && side < 7))) entry = false;
        else if (!entry && along > 4) entry = true;
        aim = entry ? e : p;
      }
      let best = -Infinity;
      for (const c of [null, ...CH]) {
        const s = clone(sim);
        let score = 0;
        const n0 = s.count;
        for (let k = 0; k < 84 / fast; k++) {
          const u = c && k < 30 / fast ? c : home(s, aim);
          s.step(u[0], u[1]);
          if (s.phase === Phase.CRASH) { score -= 1000 - k * 5; break; }
          if (s.phase === Phase.DONE || s.count > n0) { score += 200 - k; break; }
        }
        const e = Math.abs(wrap(Math.atan2(aim[0] - s.x, aim[2] - s.z) - s.yaw));
        score -= Math.hypot(aim[0] - s.x, (aim[1] - s.y) * 1.2, aim[2] - s.z) + e * 12;
        score += s.boost * surf;
        if (score > best) { best = score; input = c || home(sim, aim); }
      }
    }
    return input;
  };
}
export function autopilot(level, maxT = 240, opts = {}) {
  const sim = new Sim(level, opts), pilot = makePilot(level, opts);
  while (sim.t < maxT && sim.phase !== Phase.DONE && sim.phase !== Phase.LOST) sim.step(...pilot(sim));
  return { sim };
}
