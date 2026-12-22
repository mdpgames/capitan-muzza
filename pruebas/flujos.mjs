// Recorre el juego como un jugador. Cada bloque usa su propia página y corren todos a la vez.
import { open, shot, pilotJs } from './comun.mjs';
const res = [], ok = (n, v, x = '') => res.push(`${v ? 'OK  ' : 'MAL '} ${n} ${x}`);
const click = (p, a) => p.tap(`#ui [data-a="${a}"]`);
const fast = (p, until) => p.evaluate((until) => { const g = CM.game, s = g.sim, f = PILOTO.makePilot(g.level); CM.auto = f; g.count = 0.01; while (s.t < 150 && !['done', 'lost'].includes(s.phase) && !(until === 'goal' && s.next < 0 && Math.hypot(s.x - g.level.goal.x, s.z - g.level.goal.z) < 22)) s.step(...f(s)); }, until);
const touch = async (p, type, x, y) => { const c = (p.cdp ||= await p.context().newCDPSession(p)); await c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); };
const run = async (name, data, fn) => { const o = await open({ data }); try { const p = await o.newPage(); await p.addScriptTag({ content: pilotJs }); await fn(p, o); } catch (e) { ok(name, false, e.message.split('\n')[0]); } ok(name + ': sin errores de consola', !o.errors.filter((e) => !/closed before the connection/.test(e)).length, [...new Set(o.errors)].join(' | ')); await o.browser.close(); };
const quiet = { sound: false, music: false, seen: true };

await Promise.all([
  run('joystick', { unlocked: 0 }, async (p) => {
    await shot(p, 'menu0'); await click(p, 'play'); await p.waitForTimeout(500);
    ok('guía del joystick la primera vez', !(await p.evaluate(() => document.querySelector('#hint').hidden)));
    await shot(p, 'cuenta'); await p.waitForFunction(() => CM.state === 'fly');
    const stickX = () => p.evaluate(() => { const r = document.querySelector('#stick').getBoundingClientRect(); return r.x + r.width / 2; });
    const st = () => p.evaluate(() => ({ y: CM.game.sim.y, yaw: CM.game.sim.yaw, pitch: CM.game.sim.pitch }));
    await touch(p, 'touchStart', 320, 700); ok('salta a la derecha', Math.abs((await stickX()) - 320) < 1, await stickX());
    await touch(p, 'touchMove', 320, 640); await p.waitForTimeout(500); const a = await st(); ok('arriba sube', a.pitch > 0.4, a.pitch.toFixed(2)); await shot(p, 'derecha');
    await touch(p, 'touchEnd'); ok('se queda a la derecha', (await stickX()) > 290);
    await touch(p, 'touchStart', 70, 700); ok('salta a la izquierda', (await stickX()) < 100);
    await touch(p, 'touchMove', 130, 700); await p.waitForTimeout(500); const b = await st(); ok('derecha gira a la derecha', b.yaw < a.yaw - 0.2, (b.yaw - a.yaw).toFixed(2));
    await touch(p, 'touchEnd'); await p.waitForTimeout(700); ok('al soltar vuela derecho', Math.abs((await st()).pitch) < 0.1);
    await p.tap('#pause'); await p.waitForTimeout(350); await shot(p, 'pausa');
    const t = await p.evaluate(() => CM.game.sim.t); await p.waitForTimeout(300); ok('la pausa frena el tiempo', t === await p.evaluate(() => CM.game.sim.t));
    await p.tap('#ui [data-a="invert"][data-v="true"]'); await click(p, 'resume');
    await touch(p, 'touchStart', 195, 700); await touch(p, 'touchMove', 195, 640); await p.waitForTimeout(450); ok('invertido: arriba baja', (await st()).pitch < -0.2 || (await st()).y < 3); await touch(p, 'touchEnd');
    // Borde del mapa
    await p.evaluate(() => { const g = CM.game, s = g.sim; s.x = g.level.radius + 30; s.z = 0; s.y = 30; s.yaw = Math.PI / 2; CM.auto = () => [0, 0]; });
    await p.waitForFunction(() => CM.game.sim.turning, null, { timeout: 4000 }); await p.waitForFunction(() => !CM.game.sim.turning, null, { timeout: 5000 });
    ok('en el borde gira hacia la isla', await p.evaluate(() => { const s = CM.game.sim; return Math.sin(s.yaw) * -s.x + Math.cos(s.yaw) * -s.z > 0; }));
    // Perder: derecho contra una pared tres veces
    await p.evaluate(() => { const s = CM.game.sim; s.lives = 1; const b = CM.game.level.boxes.find((q) => q.city); s.x = b.x; s.z = b.z - 25; s.y = 2; s.yaw = 0; s.hist = []; s.safe = 0; });
    await p.waitForSelector('text=Perdiste', { timeout: 9000 }); await p.waitForTimeout(350); await shot(p, 'perdiste'); await click(p, 'again'); ok('reintentar arranca la cuenta', await p.evaluate(() => CM.state === 'count' && CM.game.sim.lives === 3));
  }),
  run('entrega', { ...quiet }, async (p) => {
    await click(p, 'play'); await fast(p, 'goal'); await p.waitForTimeout(150); await shot(p, 'pizzeria');
    await p.waitForSelector('.card', { timeout: 15000 }); await p.waitForTimeout(1900); await shot(p, 'entrega');
    ok('guarda estrellas y abre el nivel 2', await p.evaluate(() => CM.save.stars[0] >= 1 && CM.save.unlocked === 1), await p.evaluate(() => JSON.stringify(CM.save.best[0])));
    await click(p, 'next'); ok('sigue al nivel 2', await p.evaluate(() => CM.game.n === 1));
  }),
  run('día', { ...quiet, unlocked: 23, stars: Object.fromEntries(Array.from({ length: 23 }, (_, i) => [i, 1 + (i * 7) % 3])) }, async (p) => {
    await click(p, 'levels'); await shot(p, 'niveles'); await click(p, 'menu'); await click(p, 'settings'); await shot(p, 'opciones'); await click(p, 'menu');
    await click(p, 'day'); await shot(p, 'dia0'); await click(p, 'playday'); await fast(p); await p.waitForSelector('.card', { timeout: 15000 });
    await click(p, 'day'); await shot(p, 'dia1'); ok('aparece en el ranking', await p.isVisible('.row'));
    await click(p, 'ghost'); await p.evaluate(() => { CM.game.count = 0.01; CM.auto = PILOTO.makePilot(CM.game.level); }); await p.waitForTimeout(1500);
    ok('la sombra vuela', await p.evaluate(() => CM.game.ghost.root.position.distanceTo(CM.game.hero.root.position) < 30)); await shot(p, 'sombra');
    ok('no cambia el progreso de niveles', await p.evaluate(() => CM.save.unlocked === 23));
  }),
  run('carrera', { ...quiet }, async (p, o) => {
    const q = await o.newPage(); await q.addScriptTag({ content: pilotJs });
    await click(p, 'friends'); await click(q, 'friends'); await shot(p, 'carrera');
    const code = await p.textContent('.code b'); await q.fill('#code', code);
    await Promise.all([p, q].map((x) => x.waitForFunction(() => CM.game && CM.state === 'fly', null, { timeout: 30000 })));
    ok('los dos en el mismo nivel', (await p.evaluate(() => CM.game.n)) === (await q.evaluate(() => CM.game.n)));
    await Promise.all([p, q].map((x) => x.evaluate(() => { CM.auto = PILOTO.makePilot(CM.game.level); }))); await p.waitForTimeout(2500);
    ok('llega la posición del amigo', await p.evaluate(() => !!CM.duel.pos)); await shot(p, 'duelo');
    await fast(p); await p.waitForSelector('text=Falta que llegue', { timeout: 9000 }); await fast(q); await q.waitForSelector('table', { timeout: 9000 }); await p.waitForSelector('text=¡Ganaste!', { timeout: 9000 }); await shot(p, 'ganaste'); await shot(q, 'perdiste2');
    await click(p, 'rematch'); await click(q, 'rematch'); await p.waitForFunction(() => CM.state === 'count', null, { timeout: 9000 }); ok('revancha', true);
    await q.close(); await p.waitForSelector('text=se desconectó', { timeout: 25000 }); ok('avisa si se va el amigo', true);
  }),
]);
console.log(res.sort().join('\n'));
