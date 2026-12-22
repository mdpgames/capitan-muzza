// Junta todo en un solo HTML que abre con doble clic.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
const textures = { name: 'texturas', setup(b) {
  b.onResolve({ filter: /\*\.png$/ }, () => ({ path: 'texturas', namespace: 'tex' }));
  b.onLoad({ filter: /.*/, namespace: 'tex' }, () => ({ resolveDir: resolve('arte/tex'), contents: readdirSync('arte/tex').filter((f) => f.endsWith('.png')).map((f, i) => `import t${i} from './${f}';`).join('') + 'export default {' + readdirSync('arte/tex').filter((f) => f.endsWith('.png')).map((f, i) => `${f.slice(0, -4)}:t${i}`).join(',') + '}' }));
} };
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, write: false, format: 'iife', target: 'es2021', loader: { '.png': 'dataurl' }, plugins: [textures], legalComments: 'none' });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const css = readFileSync('src/style.css', 'utf8').replace('FONT', 'data:font/woff2;base64,' + readFileSync('fuentes/alfa-slab-one-latin.woff2').toString('base64'));
const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
writeFileSync('CapitanMuzza.html', html);
writeFileSync('index.html', html); // la que publica GitHub Pages
console.log('CapitanMuzza.html', (html.length / 1048576).toFixed(2), 'MB');
