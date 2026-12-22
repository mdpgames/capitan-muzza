// Celulares chicos y anchos, y cuadros por segundo con el procesador frenado 4 veces.
import { open, shot, pilotJs } from './comun.mjs';
await Promise.all([[360, 640], [412, 915], [1280, 720]].map(async (size) => {
  const o = await open({ size, data: { seen: true, sound: false, unlocked: 94 } }), p = await o.newPage(); await p.addScriptTag({ content: pilotJs });
  await p.waitForTimeout(500); await shot(p, `t${size[0]}-menu`); await p.tap('[data-a=play]'); await p.waitForFunction(() => CM.state === 'fly'); 
  const c = await p.context().newCDPSession(p); if (size[0] === 412) await c.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const fps = await p.evaluate(() => new Promise((ok) => { CM.auto = () => [0.2, 0.3]; let n = 0, worst = 0, l = performance.now(), t0 = l; const f = (t) => { worst = Math.max(worst, t - l); l = t; n++; t - t0 < 2500 ? requestAnimationFrame(f) : ok(`${(n / 2.5).toFixed(0)} fps, peor cuadro ${worst.toFixed(0)} ms`); }; requestAnimationFrame(f); }));
  await shot(p, `t${size[0]}`); console.log(size.join('x'), fps, o.errors); await o.browser.close();
}));
