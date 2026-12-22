// El joystick tiene que verse, ir al dedo y mostrar el movimiento, en celular y en ventana ancha de compu.
import { open, shot } from './comun.mjs';
let bad = 0;
const rows = await Promise.all([[390, 844], [360, 640], [1280, 720], [1920, 1080]].map(async (size) => {
  const o = await open({ size, data: { seen: true, sound: false, music: false } }), p = await o.newPage(), out = [];
  const ok = (n, v, x = '') => { if (!v) bad++; out.push(`${v ? 'OK ' : 'MAL'} ${size.join('x')} ${n} ${x}`); };
  await p.click('[data-a=play]'); await p.waitForFunction(() => CM.state === 'fly');
  const g = await p.locator('#game').boundingBox();
  const info = () => p.evaluate(() => { const c = (q) => { const b = document.querySelector(q).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, s = document.querySelector('#stick').getBoundingClientRect(), j = document.querySelector('#game').getBoundingClientRect(); return { base: c('#stick'), knob: c('#stick i'), rim: +document.querySelector('#stick u').style.opacity, inside: s.left >= j.left && s.right <= j.right && s.bottom <= j.bottom && s.top > j.top + j.height / 2 }; });
  ok('se ve abajo sin tocar', (await info()).inside);
  for (const [n, fx, fy] of [['izquierda', 0.2, 0.8], ['derecha', 0.8, 0.85], ['arriba de todo', 0.5, 0.35], ['borde derecho', 0.97, 0.8]]) {
    const x = g.x + g.width * fx, y = g.y + g.height * fy;
    await p.evaluate(() => { const s = CM.game.sim; s.x = 0; s.z = 0; s.y = 62; s.safe = 9; });
    await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(60);
    const a = await info(); ok(`${n}: va al dedo y arranca en cero`, Math.hypot(a.base[0] - x, a.base[1] - y) < 1.5 && Math.hypot(a.knob[0] - x, a.knob[1] - y) < 1.5 && a.rim === 0);
    const dir = fx > 0.9 ? 1 : -1; await p.mouse.move(x + dir * (fx > 0.9 ? 9 : 45), y - 12); await p.waitForTimeout(60);
    const b = await info(); ok(`${n}: la perilla y la flecha se mueven`, (b.knob[0] - a.knob[0]) * dir > 5 && b.rim > 0.3);
    if (n === 'derecha') await shot(p, `joy${size[0]}`);
    await p.mouse.up();
    await p.waitForTimeout(40); const c = await info(); ok(`${n}: al soltar queda visible de ese lado`, c.inside && (fx < 0.4 ? c.base[0] < g.x + g.width * 0.45 : fx > 0.6 ? c.base[0] > g.x + g.width * 0.55 : true));
  }
  await p.keyboard.down('ArrowRight'); const k = await info(); ok('con teclado también se mueve', k.knob[0] - k.base[0] > 30); await p.keyboard.up('ArrowRight');
  ok('sin errores', !o.errors.length, o.errors.join()); await o.browser.close(); return out;
}));
console.log(rows.flat().filter((l) => bad === 0 ? /1920/.test(l) : l.startsWith('MAL')).join('\n')); console.log('fallas:', bad, 'de', rows.flat().length); process.exit(bad ? 1 : 0);
