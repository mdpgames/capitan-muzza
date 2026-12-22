// Cada momento con juice: que pase, que termine y que se pueda apagar.
import { open, shot, pilotJs } from './comun.mjs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'OK ' : 'MAL'} ${n} ${x}`); };
const base = { v: 2, seen: true, sound: true, music: true, unlocked: 30, fx: true };
const go = async (extra, n, fn, name) => { const o = await open({ data: { ...base, ...extra } }), p = await o.newPage(); p.setDefaultTimeout(15000); await p.addScriptTag({ content: pilotJs }); try { if (n != null) { await p.click('[data-a=levels]'); await p.click(`[data-a=level][data-v="${n}"]`); await p.waitForFunction(() => CM.game); } await fn(p); } catch (e) { ok(name, false, e.message.slice(0, 300)); } ok(name + ' sin errores', !o.errors.length, [...new Set(o.errors)].join(' | ').slice(0, 300)); await o.browser.close(); };
// Adelanta el motor con el piloto hasta que falte poco para la próxima pizza
const near = (p, k, d = 9) => p.evaluate(([k, d]) => { const g = CM.game, s = g.sim, f = PILOTO.makePilot(g.level); CM.auto = f; g.count = Math.min(g.count, 0.01); while (s.t < 150 && !(s.count >= k && (() => { const q = s.target(); return Math.hypot(q[0] - s.x, q[1] - s.y, q[2] - s.z) < d; })())) s.step(...f(s)); s.events.length = 0; }, [k, d]);
await Promise.all([
  go({}, 0, async (p) => {
    await p.waitForFunction(() => CM.state === 'fly', null, { polling: 'raf' }); await p.waitForTimeout(110); ok('largada abre la lente', await p.evaluate(() => CM.camera.fov > 82), await p.evaluate(() => CM.camera.fov.toFixed(0))); await shot(p, 'j-go');
    await near(p, 0); await p.waitForFunction(() => CM.game.sim.count === 1, null, { polling: 'raf' }); ok('pausa de impacto y pizza volando', await p.evaluate(() => CM.game.juice.stop > 0 && !!document.querySelector('#fly .sp'))); await p.waitForTimeout(110); await shot(p, 'j-pizza');
    await p.waitForTimeout(900); ok('todo vuelve a su lugar', await p.evaluate(() => !document.querySelector('#fly').children.length && CM.game.juice.stop <= 0 && CM.camera.fov < 92 && Math.abs(CM.game.hero.root.scale.z - 1) < 0.05));
    await near(p, 3); await p.waitForFunction(() => CM.game.sim.count === 4, null, { polling: 'raf' }); await p.waitForTimeout(330); ok('última pizza: giro y estela dorada', await p.evaluate(() => CM.game.juice.gold > 0 && CM.game.juice.spin > 0)); await shot(p, 'j-todas');
    await p.waitForFunction(() => CM.state === 'end', null, { timeout: 15000 }); await p.waitForTimeout(1750); await shot(p, 'j-fuegos'); await p.waitForSelector('.card'); await p.waitForTimeout(1500); await shot(p, 'j-tarjeta'); ok('sello de récord', await p.isVisible('.rec.go'));
    await p.waitForTimeout(3800); ok('los papelitos se limpian', await p.evaluate(() => !document.querySelector('#fly').children.length));
  }, 'pizzas'),
  go({}, 6, async (p) => {
    await p.evaluate(() => { const g = CM.game, s = g.sim; g.count = 0.01; s.y = 60; CM.auto = () => [0, 0]; g.nm = 0; const k = g.juice.kick.bind(g.juice); g.juice.kick = (v) => { if (v === 5) g.nm++; k(v); }; s.near = () => s.t > 0.2 && s.t < 0.5; });
    await p.waitForTimeout(1200); ok('casi choque: avisa una sola vez', (await p.evaluate(() => CM.game.nm)) === 1);
    await p.evaluate(() => { CM.startGame(6, 'level'); CM.game.count = 0.01; CM.auto = () => [0, 0]; }); await p.waitForFunction(() => CM.state === 'fly');
    await p.evaluate(() => { const s = CM.game.sim, b = CM.game.level.boxes.find((q) => q.city); s.safe = 0; s.x = b.x; s.z = b.z - Math.hypot(b.hx, b.hz) - 12; s.y = 2.5; s.yaw = 0; s.hist = []; });
    await p.waitForFunction(() => CM.game.sim.phase === 'crash', null, { polling: 'raf' }); await p.waitForTimeout(140); ok('choque: temblor y estallido', await p.evaluate(() => CM.game.juice.trauma > 0.3 && !!document.querySelector('.pow'))); await shot(p, 'j-choque');
  }, 'choque'),
  go({ fx: false }, 0, async (p) => {
    await near(p, 0); await p.waitForFunction(() => CM.game.sim.count === 1, null, { polling: 'raf' }); await p.waitForTimeout(60);
    ok('Efectos apagado: sin pausa, sin líneas, lente fija', await p.evaluate(() => CM.game.juice.stop <= 0 && !CM.game.juice.streaks.visible && Math.abs(CM.camera.fov - 78) < 0.01 && !document.querySelector('#fly').children.length));
  }, 'calma'),
  go({}, null, async (p) => { await p.waitForTimeout(900); await p.mouse.click(195, 420); await p.waitForTimeout(250); ok('la pizza vuela', await p.evaluate(() => CM.menuHero.flip > 0)); await shot(p, 'j-menu'); await p.click('[data-a=settings]'); await p.waitForTimeout(500); await shot(p, 'j-opciones'); await p.click('[data-v=fx]'); ok('el interruptor guarda', await p.evaluate(() => CM.save.fx === false && document.querySelector('#game').classList.contains('calm'))); }, 'menú'),
]);
console.log('fallas:', bad); process.exit(bad ? 1 : 0);
