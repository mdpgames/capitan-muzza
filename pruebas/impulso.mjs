// Las formas de tomar velocidad en el juego de verdad: roce, pizza y picada. Y las de perderla.
import { open, shot, pilotJs } from './comun.mjs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'OK ' : 'MAL'} ${n} ${x}`); };
const base = { v: 9, seen: true, sound: false, music: false, unlocked: 99, fx: true };
// Vuela derecho al costado de un edificio, a gap metros de la pared
const beside = (p, n, gap, back = 26) => p.evaluate(([n, gap, back]) => {
  CM.startGame(n, 'level'); const g = CM.game, s = g.sim; g.count = 0.01; CM.auto = () => [0, 0];
  const b = g.level.boxes.filter((q) => q.city && q.hy > 6).find((b) => { for (let d = -back; d < 30; d += 2) if (s.hitStatic(b.x + b.hx + gap + 0.8, 9, b.z + d, 0.8)) return false; return true; });
  s.x = b.x + b.hx + gap + 0.8; s.z = b.z - b.hz - back; s.y = 9; s.yaw = g.camYaw = 0; s.lives = 99; g.level.hazards.length = 0;
}, [n, gap, back]);
const go = async (name, extra, fn) => { const o = await open({ data: { ...base, ...extra } }), p = await o.newPage(); p.setDefaultTimeout(9000); await p.addScriptTag({ content: pilotJs }); try { await fn(p); } catch (e) { ok(name, false, e.message.slice(0, 200)); } ok(name + ' sin errores', !o.errors.length, [...new Set(o.errors)].join(' | ').slice(0, 300)); await o.browser.close(); };
const boost = (p) => p.evaluate(() => CM.game.sim.boost);
await Promise.all([
  go('roce', { grazed: true }, async (p) => {
    await beside(p, 14, 1); await p.waitForFunction(() => CM.game.sim.graze === 1, null, { polling: 'raf' }); await p.waitForTimeout(250); await shot(p, 'i-roce');
    await p.waitForFunction(() => !CM.game.sim.graze, null, { polling: 'raf' }); const v = await boost(p); await p.waitForTimeout(80); await shot(p, 'i-despues');
    ok('rozar suma velocidad', v > 5 && !(await p.evaluate(() => CM.game.sim.crashes)), `+${v.toFixed(1)} m/s`); ok('muestra la velocidad', await p.isVisible('#speed'), await p.textContent('#speed'));
    await beside(p, 14, 6); await p.waitForTimeout(1500); ok('de lejos no suma', (await boost(p)) < 0.5);
    await p.evaluate(() => { const s = CM.game.sim; s.y = 60; s.boost = 14; }); await p.waitForTimeout(900); ok('derecho la conserva', (await boost(p)) > 12);
    await p.evaluate(() => { CM.auto = () => [1, 0]; }); await p.waitForTimeout(1200); ok('la curva cerrada la gasta', (await boost(p)) < 9, (await boost(p)).toFixed(1));
    await p.evaluate(() => { const s = CM.game.sim; s.boost = 0; s.y = 60; CM.auto = () => [0, -1]; }); await p.waitForTimeout(900); ok('en picada suma', (await boost(p)) > 4, (await boost(p)).toFixed(1));
    await p.evaluate(() => { const s = CM.game.sim; s.boost = 14; s.safe = 0; s.crash(); }); await p.waitForTimeout(100); ok('chocar la borra', (await boost(p)) === 0 && !(await p.isVisible('#speed')));
  }),
  go('explicación', { grazed: false }, async (p) => {
    await p.evaluate(() => { CM.startGame(14, 'level'); CM.game.count = 0.01; CM.game.sim.lives = 99; CM.auto = PILOTO.makePilot(CM.game.level); });
    await p.waitForSelector('#tip:not([hidden])', { timeout: 15000 }); ok('sale con un edificio adelante', true, await p.textContent('#tip')); await shot(p, 'i-frase');
    await p.waitForFunction(() => document.querySelector('#tip').hidden, null, { timeout: 7000 }); ok('se va sola', true);
    await p.evaluate(() => { CM.game.sim.grazeT = 1; }); await p.waitForTimeout(100); ok('no vuelve después de rozar', await p.evaluate(() => CM.save.grazed));
  }),
  go('pizza y piso', { grazed: true, fx: false }, async (p) => {
    const r = await p.evaluate(() => { CM.startGame(0, 'level'); const { level, sim } = CM.game, S = sim.constructor, s = new S(level), q = level.rings[0]; s.x = q.x; s.y = q.y; s.z = q.z - 6; for (let i = 0; i < 20; i++) s.step(0, 0); const pizza = s.boost, f = new S({ ...level, boxes: [], grid: new Map(), hazards: [], rings: [{ ...q, x: 999 }] }); f.x = 0; f.z = 0; f.y = 2; for (let i = 0; i < 90; i++) f.step(0, -1); return { pizza, piso: f.boost }; });
    ok('la pizza empuja', r.pizza > 4, r.pizza.toFixed(1)); ok('volar al ras del piso no regala velocidad', r.piso < 1.5, r.piso.toFixed(1));
    await beside(p, 53, 1); await p.waitForFunction(() => CM.game.sim.boost > 4, null, { polling: 'raf' }); ok('sin Efectos la lente no cambia', await p.evaluate(() => Math.abs(CM.camera.fov - 78) < 0.01)); await shot(p, 'i-noche');
  }),
]);
console.log('fallas:', bad); process.exit(bad ? 1 : 0);
