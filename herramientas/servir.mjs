// Sirve el juego en la red de casa para abrirlo desde el celular.
import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { networkInterfaces } from 'node:os';
createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); createReadStream('CapitanMuzza.html').pipe(r); }).listen(8123, () => {
  for (const l of Object.values(networkInterfaces()).flat()) if (l.family === 'IPv4' && !l.internal) console.log(`En el celular (mismo wifi): http://${l.address}:8123`);
});
