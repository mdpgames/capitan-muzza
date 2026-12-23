// Juega los 100 niveles con el piloto automático, repartidos entre varios procesos (usa la mitad de los núcleos).
// Si el piloto choca en un nivel, prueba otra disposición. Con --revisar solo comprueba lo que ya está en pars.json.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const engine = resolve('pruebas/.motor.mjs');
if (isMainThread) {
  await build({ stdin: { contents: "export * from './src/levels.js'; export * from './herramientas/piloto.mjs';", resolveDir: process.cwd() }, bundle: true, platform: 'node', format: 'esm', outfile: engine });
  const check = process.argv.includes('--revisar');
  const old = JSON.parse(readFileSync('src/pars.json', 'utf8'));
  // --solo 99,12: busca de nuevo esos niveles, con más intentos, y no toca los demás
  const at = process.argv.indexOf('--solo'), only = at > 0 ? process.argv[at + 1].split(',').map((v) => v - 1) : null, todo = only || Array.from({ length: 100 }, (_, i) => i);
  const res = [];
  let nextLevel = 0;
  await Promise.all(Array.from({ length: Math.max(2, availableParallelism() >> 1) }, () => new Promise((ok, fail) => {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { check, old, only: !!only } });
    const feed = () => (nextLevel < todo.length ? w.postMessage(todo[nextLevel++]) : w.postMessage(null));
    w.on('message', (r) => { if (r) res[r.n] = r; feed(); });
    w.on('error', fail); w.on('exit', ok);
  })));
  const bad = res.filter((r) => !r.pick).map((r) => r.n + 1);
  console.log(res.map((r) => `${r.n + 1}:${r.tries}i/${r.pick?.par ?? '-'}s`).join('  '));
  console.log('sin solución:', bad.length ? bad.join(', ') : 'ninguno');
  const ok = res.filter((r) => r.pick);
  const f = ok.filter((r) => r.info.fast), q = ok.filter((r) => r.info.real);
  console.log('tiempo contra la referencia: volando normal', (q.reduce((s, r) => s + r.info.real / r.pick.par, 0) / q.length).toFixed(3), `(${q.length} niveles)`, '· buscando impulso', (f.reduce((s, r) => s + r.info.fast / r.pick.par, 0) / f.length).toFixed(3), `(${f.length} niveles)`);
  console.log('cambiaron de disposición:', ok.filter((r) => r.pick.a !== old[r.n].a).map((r) => r.n + 1).join(', ') || 'ninguno');
  if (!check) writeFileSync('src/pars.json', JSON.stringify(old.map((o, n) => (res[n] ? res[n].pick || { a: 0, par: 60 } : o))));
  process.exit(bad.length ? 1 : 0);
} else {
  const { makeLayout, autopilot } = await import(pathToFileURL(engine));
  parentPort.on('message', (n) => {
    if (n === null) return process.exit(0);
    let pick = null, tries = 0, info = null;
    const list = workerData.check ? [workerData.old[n].a] : [...new Set([workerData.old[n].a, ...Array.from({ length: workerData.only ? 150 : 40 }, (_, i) => i)])]; // primero el recorrido que ya tiene
    for (const a of list) {
      tries++;
      const lv = makeLayout(n, a);
      if (!lv) continue;
      // El tiempo de referencia sale sin impulso: las estrellas no exigen arriesgar
      const { sim } = autopilot(lv, 200, { momentum: false });
      if (sim.phase !== 'done' || sim.crashes) continue;
      // Y con el impulso real también se tiene que poder terminar sin chocar
      const clean = (s) => s.phase === 'done' && !s.crashes, real = autopilot(lv, 100).sim, fast = autopilot(lv, 100, { surf: 2.5 }).sim;
      const good = [real, fast].filter(clean);
      for (const surf of [-3, -8, 1, 5]) // con menos de 0 vuela prudente: evita la velocidad
        if (!good.length) good.push(...[autopilot(lv, 100, { surf }).sim].filter(clean));
      if (good.length) { pick = { a, par: Math.round(sim.t * 10) / 10 }; info = { real: good.includes(real) ? real.t : null, fast: good.includes(fast) ? fast.t : null }; break; }
    }
    parentPort.postMessage({ n, pick, tries, info });
  });
  parentPort.postMessage(null);
}
