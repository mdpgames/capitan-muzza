// Red sin servidor propio (viene de Quinto Carril). PeerJS presenta a los dos teléfonos; los datos van directo.
import { Peer as PeerLib } from 'peerjs';

const PREFIX = 'capitan-muzza-1-';
const ABC = 'ABCDEFGHJKLMNPQRTUVWXYZ'; // sin letras que se confundan con números
const SILENCE = 12000;
export const makeCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), (n) => ABC[n % ABC.length]).join('');
export const cleanCode = (t) => String(t || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

const loadPeer = async () => PeerLib;

// on: { open(), message(data), close(), error(tipo) } — tipos: 'no-existe', 'sin-conexion', 'codigo-usado'
export class Link {
  constructor(code, isHost, on, quick = false) {
    Object.assign(this, { code, isHost, on, quick, ended: false, opened: false, send_: null });
    this.lastSeen = Date.now();
    this.local();
    this.remote();
    this.beat = setInterval(() => {
      if (!this.opened) return;
      this.raw({ t: 'latido' });
      if (Date.now() - this.lastSeen > SILENCE) this.finish('close');
    }, 3000);
  }
  begin(send) {
    if (this.opened || this.ended) return false;
    this.opened = true;
    this.send_ = send;
    this.lastSeen = Date.now();
    clearTimeout(this.retry);
    // Suelta el código para que lo pueda usar la próxima pareja; la conexión directa sigue.
    setTimeout(() => { if (this.peer && !this.peer.destroyed) this.peer.disconnect(); }, 1500);
    this.on.open();
    return true;
  }
  receive(data) {
    if (this.ended || !data || typeof data !== 'object') return;
    this.lastSeen = Date.now();
    if (data.t === 'chau') this.finish('close');
    else if (data.t !== 'latido') this.on.message(data);
  }
  raw(data) { try { this.send_?.(data); } catch { /* el latido detecta el corte */ } }
  send(data) { if (this.opened && !this.ended) this.raw(data); }

  // Dos pestañas del mismo navegador se hablan sin internet.
  local() {
    if (!window.BroadcastChannel || location.search.includes('solo-red')) return;
    const ch = (this.channel = new BroadcastChannel(PREFIX + this.code));
    const mine = Math.random();
    let other = null;
    const talk = (to) => (data) => ch.postMessage({ from: mine, to, data });
    ch.onmessage = ({ data: m }) => {
      if (this.isHost && m.hola && !this.opened) { other = m.from; ch.postMessage({ from: mine, to: other, si: 1 }); this.begin(talk(other)); }
      else if (!this.isHost && m.si && m.to === mine) { other = m.from; this.begin(talk(other)); }
      else if (m.to === mine && m.from === other && m.data) this.receive(m.data);
    };
    if (!this.isHost) ch.postMessage({ from: mine, hola: 1 });
  }
  async remote() {
    let Peer;
    try { Peer = await loadPeer(); } catch { this.offline(); return; }
    if (this.ended || this.opened) return;
    const peer = (this.peer = this.isHost ? new Peer(PREFIX + this.code) : new Peer());
    const wire = (conn) => {
      conn.on('data', (d) => { if (this.conn === conn) this.receive(d); });
      conn.on('close', () => { if (this.conn === conn) this.finish('close'); });
    };
    const accept = (conn) => { conn.on('open', () => { if (this.begin((d) => conn.send(d))) this.conn = conn; else conn.close(); }); wire(conn); };
    const started = Date.now();
    const call = () => {
      if (this.ended || this.opened || peer.destroyed) return;
      accept(peer.connect(PREFIX + this.code, { reliable: true, serialization: 'json' }));
      clearTimeout(this.retry);
      this.retry = setTimeout(call, 9000);
      if (Date.now() - started > (this.quick ? 15000 : 45000)) this.finish('error', 'no-existe');
    };
    peer.on('open', () => { this.online = true; this.on.online?.(); if (!this.isHost) call(); });
    peer.on('connection', (conn) => {
      if (!this.isHost || this.opened) { conn.on('open', () => conn.close()); return; }
      accept(conn);
    });
    // El celular corta el aviso de sala cuando la app queda atrás (por ejemplo, al mandar el link).
    peer.on('disconnected', () => { if (!this.ended && !this.opened) this.wake(); });
    peer.on('error', (e) => {
      if (this.ended || this.opened) return;
      if (e.type === 'peer-unavailable') {
        if (this.quick || Date.now() - started > 12000) this.finish('error', 'no-existe');
        else { clearTimeout(this.retry); this.retry = setTimeout(call, 2000); }
      } else if (e.type === 'unavailable-id') this.finish('error', 'codigo-usado');
      else if (peer.destroyed || ['network', 'server-error', 'socket-error', 'browser-incompatible'].includes(e.type)) {
        if (!this.online) this.offline();
      }
    });
    this.onShow = () => { if (!document.hidden) this.wake(); };
    document.addEventListener('visibilitychange', this.onShow);
  }
  offline() {
    if (this.ended || this.opened) return;
    if (this.isHost && !this.quick) this.on.offline?.();
    else this.retry = setTimeout(() => { if (!this.opened) this.finish('error', 'sin-conexion'); }, 1500);
  }
  wake() {
    setTimeout(() => { if (this.peer && !this.ended && !this.opened && this.peer.disconnected && !this.peer.destroyed) this.peer.reconnect(); }, 600);
  }
  finish(kind, detail) {
    if (this.ended) return;
    this.shut();
    this.on[kind]?.(detail);
  }
  shut() {
    if (this.ended) return;
    this.raw({ t: 'chau' });
    this.ended = true;
    clearInterval(this.beat);
    clearTimeout(this.retry);
    document.removeEventListener('visibilitychange', this.onShow);
    const { channel, peer } = this;
    setTimeout(() => { channel?.close(); peer?.destroy(); }, 300);
  }
}

