// Capturas de cada mecánica: el piloto adelanta el motor sin dibujar y frena a N metros de una pieza del tipo pedido.
import { open, shot, pilotJs } from './comun.mjs';
const { browser, errors, newPage } = await open({ data: { unlocked: 12, seen: true, sound: false, music: false, stars: { 0: 3, 1: 2, 2: 3, 3: 1 } } });
const want = (process.argv[2] || 'menu,arch:5,crane:15,windmill:25,fire:35,balloon:45,laser:55,wind:65,pigeon:65,press:75,drones:85,storm:95').split(','), dist = +(process.argv[3] || 24);
let i = 0;
const work = async () => {
  const p = await newPage(); await p.addScriptTag({ content: pilotJs });
  while (i < want.length) {
    const w = want[i++], [kind, n] = w.split(':');
    if (kind === 'menu') { await p.waitForTimeout(600); await shot(p, 'menu'); continue; }
    const r = await p.evaluate(({ kind, n, dist }) => {
      for (let q = +n; q < +n + 5; q++) {
        CM.startGame(q, 'level'); const g = CM.game, k = g.level.rings.findIndex((r) => kind === 'goal' || r.kind === kind); if (k < 0) continue;
        const pilot = PILOTO.makePilot(g.level), s = g.sim; g.count = 0.01; CM.auto = pilot;
        const tg = kind === 'goal' ? g.level.goal : g.level.rings[k];
        while (s.t < 90 && s.phase !== 'done' && !((kind === 'goal' ? s.next === -1 : s.next === k) && Math.hypot(s.x - tg.x, s.z - tg.z) < dist)) s.step(...pilot(s));
        g.camYaw = s.yaw; return `${kind} nivel ${q + 1} t=${s.t.toFixed(1)} choques=${s.crashes}`;
      }
      return kind + ' no está';
    }, { kind, n, dist });
    await p.waitForTimeout(260); await shot(p, kind); console.log(r);
  }
};
await Promise.all([work(), work(), work(), work()]);
console.log('errores:', [...new Set(errors)]);
await browser.close();
