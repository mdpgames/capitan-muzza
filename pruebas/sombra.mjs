// Temporizador, sombra al rejugar y aspecto de los 10 primeros niveles.
import { open, shot, pilotJs } from './comun.mjs';
let bad = 0; const ok = (n, v, x = '') => { if (!v) bad++; console.log(`${v ? 'OK ' : 'MAL'} ${n} ${x}`); };
const data = { v: 2, seen: true, sound: false, music: false, unlocked: 60 };
const start = async (p, n) => { await p.click('[data-a=levels]'); await p.click(`[data-a=level][data-v="${n}"]`); await p.waitForFunction((n) => CM.game?.n === n, n); };
const finish = (p, slow) => p.evaluate((slow) => { const g = CM.game, s = g.sim, f = PILOTO.makePilot(g.level); CM.auto = f; g.count = 0.01; if (slow) for (let i = 0; i < slow * 60; i++) { s.x = g.level.start.x; s.z = g.level.start.z; s.y = 60; s.step(0, 0); } while (s.t < 150 && !['done', 'lost'].includes(s.phase)) s.step(...f(s)); }, slow);
const looks = async (list) => { const o = await open({ data, size: [390, 844] }), p = await o.newPage(); p.setDefaultTimeout(9000); for (const n of list) { await start(p, n); await p.evaluate(() => { CM.game.count = 0.01; }); await p.waitForTimeout(900); await shot(p, `n${n}`); await p.reload(); await p.waitForSelector('.main'); } ok(`niveles ${list.map((n) => n + 1)} sin errores`, !o.errors.length, [...new Set(o.errors)].join(' | ').slice(0, 300)); await o.browser.close(); };
const ghost = async () => {
  const o = await open({ data }), p = await o.newPage(); p.setDefaultTimeout(15000); await p.addScriptTag({ content: pilotJs });
  await start(p, 5); ok('primera vez: sin sombra', await p.evaluate(() => !CM.game.ghost));
  await finish(p, 0); await p.waitForSelector('.card', { timeout: 15000 });
  const t1 = await p.evaluate(() => CM.save.tracks[5]?.length); ok('guarda el recorrido', t1 > 50, t1);
  await p.click('[data-a=again]'); ok('al rejugar aparece la sombra', await p.evaluate(() => !!CM.game.ghost && CM.game.ghostPizzas.length === CM.game.level.rings.length));
  await p.evaluate(() => { const g = CM.game, f = PILOTO.makePilot(g.level); g.count = 0.01; CM.auto = f; setTimeout(() => { const s = g.sim; s.x -= Math.sin(s.yaw) * 7 - Math.cos(s.yaw) * 2; s.z -= Math.cos(s.yaw) * 7 + Math.sin(s.yaw) * 2; }, 900); }); await p.waitForTimeout(1300); await shot(p, 'rejugar');
  ok('la sombra se ve y vuela', await p.evaluate(() => CM.game.ghost.root.visible && CM.game.ghost.root.position.length() > 1));
  await finish(p, 4); await p.waitForSelector('.card', { timeout: 15000 }); await p.waitForTimeout(1500); await shot(p, 'peor');
  ok('más lento no pisa la sombra', (await p.evaluate(() => CM.save.tracks[5].length)) === t1); ok('muestra la diferencia', await p.isVisible('.took .slow'), await p.textContent('.took'));
  await p.click('[data-a=again]'); await p.evaluate(() => { const s = CM.game.sim, c = CM.game.level.par * 2.6; CM.game.count = 0.01; s.y = 60; s.lives = 99; s.t = c - 8; CM.auto = () => [0.3, 0]; }); await p.waitForTimeout(700);
  ok('últimos segundos en rojo', await p.evaluate(() => document.querySelector('.mid').classList.contains('late')), await p.textContent('.clock')); await shot(p, 'apuro');
  await p.evaluate(() => { CM.game.sim.t += 9; }); await p.waitForTimeout(300); ok('frío en cero', (await p.textContent('.clock b')) === '0' && await p.evaluate(() => document.querySelector('.mid').classList.contains('cold')));
  ok('sombra sin errores', !o.errors.length, o.errors.join().slice(0, 300)); await o.browser.close();
};
await Promise.all([looks([0, 1, 2]), looks([3, 4, 5]), looks([6, 7, 8, 9]), looks([13, 27, 45]), ghost()].map((q) => q.catch((e) => ok('corte', false, e.message.slice(0, 300)))));
console.log('fallas:', bad); process.exit(bad ? 1 : 0);
