// Toca la pantalla de verdad y mide grados girados por segundo según cuánto se corre el dedo y el valor del slider.
import { open, shot } from './comun.mjs';
const rows = await Promise.all([0, 0.5, 1].map(async (sens) => {
  const o = await open({ data: { seen: true, sound: false, music: false, sens } }), p = await o.newPage(), c = await p.context().newCDPSession(p);
  const touch = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: 700 }] });
  await p.tap('[data-a=play]'); await p.waitForFunction(() => CM.state === 'fly');
  const out = [];
  for (const px of [16, 32, 48, 64]) {
    await p.evaluate(() => { const s = CM.game.sim; s.x = 0; s.z = 0; s.y = 65; s.yaw = 0; });
    await touch('touchStart', 195); await touch('touchMove', 195 + px); await p.waitForTimeout(350);
    out.push(await p.evaluate(async () => { const s = CM.game.sim, a = s.yaw, t = s.t; await new Promise((r) => setTimeout(r, 350)); return Math.abs((s.yaw - a) / (s.t - t) * 57.3); }));
    await touch('touchEnd'); await p.waitForTimeout(100);
  }
  let extra = '';
  if (sens === 0.5) {
    await p.tap('#pause'); await p.waitForTimeout(350); await shot(p, 'pausa');
    const b = await p.locator('.sens input').boundingBox(); await p.touchscreen.tap(b.x + b.width - 6, b.y + b.height / 2);
    extra = ` | slider al máximo guarda ${await p.evaluate(() => JSON.parse(localStorage['capitan-muzza-1']).sens)}`;
    await p.tap('[data-v=music]'); extra += ` y sigue en ${await p.inputValue('.sens input')} | tarjeta entra: ${await p.evaluate(() => { const r = document.querySelector('.card').getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })}`;
    await p.setViewportSize({ width: 360, height: 640 }); await p.waitForTimeout(150); await shot(p, 'pausa-chica');
  }
  await o.browser.close();
  return `sens ${sens}: ` + out.map((v, i) => `${(i + 1) * 25}% → ${v.toFixed(0)}°/s`).join('  ') + extra + ' ' + o.errors;
}));
console.log(rows.join('\n'));
