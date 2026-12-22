// Carrera por internet de verdad: dos navegadores separados, sin el atajo entre pestañas.
import { open, pilotJs } from './comun.mjs';
const A = await open({ hash: '?solo-red#prueba', data: { seen: true, sound: false } }), B = await open({ hash: '?solo-red#prueba', data: { seen: true, sound: false } });
try {
  const [p, q] = await Promise.all([A.newPage(), B.newPage()]);
  for (const x of [p, q]) { await x.addScriptTag({ content: pilotJs }); await x.tap('[data-a=friends]'); }
  await p.waitForTimeout(2500);
  const t0 = Date.now(); await q.fill('#code', await p.textContent('.code b'));
  await Promise.all([p, q].map((x) => x.waitForFunction(() => CM.state === 'fly', null, { timeout: 40000 })));
  console.log('conectados y volando en', Date.now() - t0, 'ms');
  for (const x of [p, q]) await x.evaluate(() => { CM.auto = PILOTO.makePilot(CM.game.level); });
  await p.waitForTimeout(3000);
  console.log('niveles', await p.evaluate(() => CM.game.n), await q.evaluate(() => CM.game.n), 'distancia sombra-amigo', await p.evaluate(() => CM.game.ghost.root.position.distanceTo(CM.game.hero.root.position).toFixed(1)));
} catch (e) { console.log('FALLO', e.message.split('\n')[0], await A.ctx.pages()[0].textContent('#ui')); }
await Promise.all([A.browser.close(), B.browser.close()]);
