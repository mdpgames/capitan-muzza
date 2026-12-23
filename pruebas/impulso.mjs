// Rampas e impulso en el juego de verdad: que se gane, se vea, se conserve y se pierda al chocar.
import { open, shot, pilotJs } from './comun.mjs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'OK ' : 'MAL'} ${n} ${x}`); };
const base = { v: 2, seen: true, sound: false, music: false, unlocked: 99, fx: true };
// Pone al héroe volando derecho hacia una rampa, corrido lx metros del filo
const aim = (p, n, lx, back = 14) => p.evaluate(([n, lx, back]) => {
  CM.startGame(n, 'level'); const g = CM.game, s = g.sim, r = g.level.ramps[0]; g.count = 0.01; CM.auto = () => [0, 0];
  const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), rx = -Math.cos(r.yaw), rz = Math.sin(r.yaw), d = r.half + back;
  s.x = r.x - fx * d + rx * lx; s.z = r.z - fz * d + rz * lx; s.y = r.y0 - (lx ? 2 : 1); s.yaw = g.camYaw = r.yaw; s.lives = 99;
}, [n, lx, back]);
const go = async (name, extra, fn) => { const o = await open({ data: { ...base, ...extra } }), p = await o.newPage(); p.setDefaultTimeout(9000); await p.addScriptTag({ content: pilotJs }); try { await fn(p); } catch (e) { ok(name, false, e.message.slice(0, 200)); } ok(name + ' sin errores', !o.errors.length, [...new Set(o.errors)].join(' | ').slice(0, 300)); await o.browser.close(); };
await Promise.all([
  go('rampa', { surfed: false }, async (p) => {
    await aim(p, 0, 2.5, 30); await p.waitForSelector('#tip:not([hidden])'); ok('la explicación sale al acercarse', true, await p.textContent('#tip')); await shot(p, 'r-antes');
    await p.waitForFunction(() => CM.game.sim.surfT > 0.35, null, { polling: 'raf' }); await shot(p, 'r-encima');
    await p.waitForFunction(() => !CM.game.sim.surf && CM.game.sim.boost > 5, null, { polling: 'raf' }); const v = await p.evaluate(() => CM.game.sim.boost);
    ok('suma velocidad y no lastima', v > 9 && (await p.evaluate(() => CM.game.sim.crashes)) === 0, `+${v.toFixed(1)} m/s`); await p.waitForTimeout(60); await shot(p, 'r-despues');
    ok('muestra la velocidad', await p.isVisible('#speed'), await p.textContent('#speed')); ok('la explicación no vuelve', !(await p.isVisible('#tip')) && await p.evaluate(() => CM.save.surfed));
    await p.evaluate(() => { const s = CM.game.sim; s.y = 60; s.boost = 15; s.safe = 0; }); await p.waitForTimeout(1000); ok('derecho la conserva', await p.evaluate(() => CM.game.sim.boost > 13));
    await p.evaluate(() => { CM.auto = () => [1, 0]; }); await p.waitForTimeout(1200); ok('la curva cerrada la gasta', await p.evaluate(() => CM.game.sim.boost < 11), await p.evaluate(() => CM.game.sim.boost.toFixed(1)));
    await p.evaluate(() => { const s = CM.game.sim; s.boost = 15; s.crash(); }); await p.waitForTimeout(100); ok('chocar la borra', await p.evaluate(() => CM.game.sim.boost === 0) && !(await p.isVisible('#speed')));
  }),
  go('todas las rampas', { surfed: true }, async (p) => {
    // De frente, de costado, por abajo y al revés: nunca puede chocar con la rampa ni trabarse
    const r = await p.evaluate(() => { let n = 0, hits = 0, stuck = 0, gain = 0; for (let lv = 0; lv < 100; lv += 7) { CM.startGame(lv, 'level'); const { level } = CM.game; CM.auto = () => [0, 0]; const S = CM.game.sim.constructor;
      for (const q of level.ramps) for (const [lx, dy, turn] of [[0, 0, 0], [3, -2, 0], [-3, -2, 0], [0, -9, 0], [0, 0, Math.PI], [12, -3, 1.2], [-12, -3, -1.2]]) { const s = new S({ ...level, boxes: [], grid: new Map(), hazards: [] }); const h = q.yaw + turn, d = Math.abs(turn) === 1.2 ? 0 : q.half + 10, fx = Math.sin(h), fz = Math.cos(h), rx = -Math.cos(q.yaw), rz = Math.sin(q.yaw); s.x = q.x - fx * d + rx * lx; s.z = q.z - fz * d + rz * lx; s.y = Math.max(2, Math.min(q.y0, q.y1) + dy); s.yaw = h; let px = s.x, pz = s.z, far = 0; for (let i = 0; i < 180; i++) { s.step(0, 0); far += Math.hypot(s.x - px, s.z - pz); px = s.x; pz = s.z; } n++; hits += s.crashes; if (far < 50 || !Number.isFinite(far)) stuck++; if (lx === 3) gain = Math.max(gain, s.boost); } } return { n, hits, stuck, gain }; });
    ok(`${r.n} entradas a rampas: ningún choque ni traba`, r.n > 100 && !r.hits && !r.stuck, JSON.stringify(r));
  }),
  go('noche y calma', { surfed: true, fx: false }, async (p) => { await aim(p, 53, -2.5, 16); await p.waitForFunction(() => CM.game.sim.surfT > 0.3, null, { polling: 'raf' }); await shot(p, 'r-noche'); ok('sin Efectos la lente no cambia', await p.evaluate(() => Math.abs(CM.camera.fov - 78) < 0.01)); }),
]);
console.log('fallas:', bad); process.exit(bad ? 1 : 0);
