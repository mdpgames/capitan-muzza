// Arma, sube a GitHub y comprueba que el link ya sirva la versión nueva.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const LINK = 'https://mdpgames.github.io/capitan-muzza/';
const run = (c, ...a) => execFileSync(c, a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] }).trim();
const hash = (b) => createHash('sha1').update(b).digest('hex');
const text = process.argv[2];
if (!text) { console.error('Falta contar qué cambió: node herramientas/publicar.mjs "Suaviza el joystick"'); process.exit(1); }
console.log(run('node', 'herramientas/armar.mjs'));
run('git', 'add', '-A');
if (run('git', 'status', '--porcelain')) run('git', 'commit', '-m', text, '-m', 'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>');
run('git', 'push', '-u', 'origin', 'main');
const mine = hash(readFileSync('index.html'));
const end = Date.now() + 100000;
while (Date.now() < end) {
  const r = await fetch(`${LINK}?v=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
  if (r?.ok && hash(Buffer.from(await r.arrayBuffer())) === mine) { console.log('Publicado:', LINK); process.exit(0); }
  await new Promise((ok) => setTimeout(ok, 4000));
}
console.error('Subido, pero el link todavía no muestra la versión nueva.'); process.exit(1);
