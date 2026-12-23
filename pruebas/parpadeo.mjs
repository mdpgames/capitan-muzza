// Mide el parpadeo: mueve la cámara unos milímetros y cuenta los pixeles que cambian mucho de color.
// Un movimiento tan chico casi no debería cambiar nada; lo que salta es parpadeo.
import { open, shot } from './comun.mjs';
const file = process.argv[2], rows = await Promise.all([[0, 5, 12], [27, 45, 63], [75, 88, 94]].map(async (list) => {
  const o = await open({ data: { v: 9, seen: true, surfed: true, grazed: true, sound: false, music: false, unlocked: 99, fx: false } }), p = await o.newPage(); if (file) { await p.goto(file + '#prueba'); await p.waitForSelector('.main'); }
  const out = [];
  for (const n of list) {
    const r = await p.evaluate((n) => {
      CM.startGame(n, 'level'); const g = CM.game, { renderer: R, camera: cam } = CM, gl = R.getContext(), W = R.domElement.width, H = R.domElement.height, a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4);
      g.hero.root.visible = false; const sc = g.world.root.parent; let bad = 0, all = 0; const heat = new Uint16Array(W * H);
      cam.fov = 78; cam.updateProjectionMatrix();
      for (const [x, y, z, yaw] of [[0, 14, -g.level.radius, 0], [40, 22, 0, 1.2], [-13.5, 9, -40, 0.03], [13, 30, 30, 3.6]]) {
        for (let i = 0; i < 9; i++) {
          cam.position.set(x + i * 0.004, y + i * 0.002, z + i * 0.006); cam.up.set(0, 1, 0); cam.lookAt(cam.position.x + Math.sin(yaw) * 9, cam.position.y - 1.5, cam.position.z + Math.cos(yaw) * 9);
          g.world.update(1, 0, g.sim, cam); R.render(sc, cam); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, b);
          if (i) for (let k = 0; k < W * H; k++) { all++; if (Math.abs(a[k * 4] - b[k * 4]) + Math.abs(a[k * 4 + 1] - b[k * 4 + 1]) + Math.abs(a[k * 4 + 2] - b[k * 4 + 2]) > 60) { bad++; heat[k]++; } }
          a.set(b);
        }
      }
      if (n === 45 || n === 12) { const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), im = x.createImageData(W, H); for (let k = 0; k < W * H; k++) { const q = ((H - 1 - Math.floor(k / W)) * W + (k % W)) * 4, h = Math.min(255, heat[k] * 60); im.data[q] = Math.max(h, b[k * 4] * 0.5); im.data[q + 1] = b[k * 4 + 1] * 0.5; im.data[q + 2] = b[k * 4 + 2] * 0.5; im.data[q + 3] = 255; } x.putImageData(im, 0, 0); globalThis.mapa = c.toDataURL(); }
      return (bad / all) * 1000;
    }, n);
    if (process.env.MAPA && (n === 45 || n === 12)) (await import('node:fs')).writeFileSync(`${process.env.MAPA}-${n}.png`, Buffer.from((await p.evaluate(() => mapa)).split(',')[1], 'base64'));
    out.push([n + 1, r]);
  }
  await o.browser.close(); return out;
}));
const f = rows.flat(); console.log((file ? 'antes ' : 'ahora ') + 'pixeles que saltan, por mil:', f.map(([n, v]) => `nivel ${n}: ${v.toFixed(1)}`).join('  '), '· promedio', (f.reduce((s, q) => s + q[1], 0) / f.length).toFixed(2));
