// Corta las láminas de Codex en texturas chicas con ffmpeg. Se corre una sola vez por lámina nueva.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
const src = 'D:/CODEX/juegos/capitan-muzza/imagenes/2026-12-22_';
mkdirSync('arte/tex', { recursive: true });
const ff = (input, vf, out) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', input, '-vf', vf, '-frames:v', '1', out]);
const sheets = {
  fachadas: ['fCream', 'fPink', 'fGlass', 'fPastel', 'fGrey', 'fBrick', 'fMetal', 'fFactory', 'fNight', 'fViolet', 'fDeco', 'fPlants', 'roof', 'tiles', 'grass', 'asphalt'],
  detalles: ['pizza', 'boxlid', 'emblem', 'cloth', '', 'shop', 'awning', '', 'hazard', 'steel', '', 'stone', 'fan', 'balloon', 'sand', 'sea'],
};
const M = 0.012; // margen para no agarrar el borde de la celda vecina
const only = process.argv[2];
for (const [sheet, names] of Object.entries(sheets)) {
  if (only && only !== sheet) continue;
  names.forEach((n, i) => {
    if (!n) return; // celda descartada
    const x = i % 4, y = Math.floor(i / 4);
    ff(`${src}${sheet}.png`, `crop=iw*${0.25 - M * 2}:ih*${0.25 - M * 2}:iw*${x * 0.25 + M}:ih*${y * 0.25 + M},scale=128:128:flags=area,format=rgb24,split[a][b];[a]palettegen=max_colors=48:reserve_transparent=0[p];[b][p]paletteuse=dither=none`, `arte/tex/${n}.png`);
  });
}
if (!only || only === 'cielo') ff(`${src}cielo.png`, 'scale=1024:512:flags=area,eq=contrast=0.5:brightness=0.12:saturation=0.4,split[a][b];[a]palettegen=max_colors=64:reserve_transparent=0[p];[b][p]paletteuse=dither=none', 'arte/tex/sky.png');
if (!only || only === 'logo') ff(`${src}logo.png`, 'crop=1010:560:5:55,scale=720:-1', 'arte/logo.png');
