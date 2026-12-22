import { chromium } from 'playwright-core';
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
mkdirSync('pruebas/capturas', { recursive: true });
export const url = pathToFileURL(resolve('CapitanMuzza.html')).href;
const r = await build({ stdin: { contents: "export * from './herramientas/piloto.mjs';", resolveDir: process.cwd() }, bundle: true, write: false, format: 'iife', globalName: 'PILOTO' });
export const pilotJs = r.outputFiles[0].text;
export async function open({ hash = '#prueba', size = [390, 844], data } = {}) {
  const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  if (data) await ctx.addInitScript((d) => { if (!sessionStorage.x) { localStorage.setItem('capitan-muzza-1', JSON.stringify(d)); sessionStorage.x = 1; } }, data);
  const errors = [];
  const newPage = async () => { const p = await ctx.newPage(); p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); }); await p.goto(url + hash); await p.waitForSelector('.main'); return p; };
  return { browser, ctx, errors, newPage };
}
export const shot = (p, name) => p.screenshot({ path: `pruebas/capturas/${name}.png` });
