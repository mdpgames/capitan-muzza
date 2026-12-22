// Cuánto tarda cada parte del juice por cuadro, con el procesador frenado 4 veces.
import { open, pilotJs } from './comun.mjs';
const o = await open({ size: [412, 915], data: { v: 2, seen: true, sound: false, unlocked: 94, fx: true } }), p = await o.newPage(); await p.addScriptTag({ content: pilotJs });
await p.tap('[data-a=play]'); await p.waitForFunction(() => CM.state === 'fly'); const c = await p.context().newCDPSession(p); await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
console.log(await p.evaluate(() => new Promise((ok) => {
  CM.auto = () => [0.2, 0.3]; const g = CM.game, T = {}, wrap = (ob, k) => { const f = ob[k].bind(ob); T[k] = [0, 0]; ob[k] = (...a) => { const t = performance.now(), r = f(...a); T[k][0] += performance.now() - t; T[k][1]++; return r; }; };
  wrap(g.sim, 'near'); wrap(g.juice, 'update'); wrap(g.juice, 'flight'); wrap(g.world, 'update'); T.mundo = T.update; wrap(g.hero, 'setPose'); wrap(CM.renderer, 'render'); wrap(g.sim, 'step');
  const ju = g.juice.update; T.juice = [0, 0]; g.juice.update = (...a) => { const t = performance.now(); ju(...a); T.juice[0] += performance.now() - t; T.juice[1]++; };
  let n = 0; const t0 = performance.now(), f = (t) => { n++; t - t0 < 5000 ? requestAnimationFrame(f) : ok(`${(n / 5).toFixed(0)} fps · ` + Object.entries(T).map(([k, v]) => `${k} ${(v[0] / n).toFixed(2)} ms/cuadro`).join(' · ')); }; requestAnimationFrame(f);
}))); await o.browser.close();
