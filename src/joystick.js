// Joystick siempre visible. Aparece justo donde se apoya el dedo; al soltar baja y espera de ese lado.
import { save, persist } from './store.js';

// Curva de respuesta: suave cerca del centro para corregir de a poco, y el giro máximo intacto en la punta.
// Va acá y no en el motor: así las sombras, la Carrera y los 100 niveles validados no cambian.
// sens 0 = exponente 2,5 (muy suave, sin trabarse) · 0,5 = 1,75 · 1 = 1 (pareja, como era al principio)
export const curve = (v, sens) => Math.sign(v) * Math.abs(v) ** (2.5 - 1.5 * sens);

export class Joystick {
  constructor(zone, el) {
    this.zone = zone; this.el = el; this.knob = el.querySelector('i'); this.rim = el.querySelector('u');
    this.x = 0; this.y = 0; this.id = null; this.keys = new Set(); this.used = false;
    this.at = save.joyX; // dónde descansa, de 0 (izquierda) a 1 (derecha)
    zone.addEventListener('pointerdown', (e) => {
      if (this.id !== null || e.target.closest('button')) return;
      e.preventDefault();
      this.id = e.pointerId; this.used = true;
      try { zone.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ }
      [this.cx, this.cy] = this.local(e); // la base va exactamente al dedo: nunca arranca torcida
      this.at = this.cx / this.size()[0];
      this.el.classList.add('on');
      this.move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) this.move(e); });
    const up = (e) => { if (e.pointerId === this.id) { save.joyX = this.at; persist(); this.release(); } };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    // Teclado, para la compu: la perilla también se mueve
    const K = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' };
    const key = (e, down) => {
      if (!K[e.key] || e.target.tagName === 'INPUT') return;
      if (down) { this.keys.add(K[e.key]); this.used = true; } else this.keys.delete(K[e.key]);
      if (this.id !== null) return;
      const k = this.keys, x = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0), y = (k.has('u') ? 1 : 0) - (k.has('d') ? 1 : 0), n = Math.hypot(x, y) || 1;
      this.x = x; this.y = y; this.el.classList.toggle('on', !!(x || y)); this.draw(x / n, -y / n);
    };
    addEventListener('keydown', (e) => key(e, true));
    addEventListener('keyup', (e) => key(e, false));
    addEventListener('blur', () => { this.keys.clear(); this.release(); });
    addEventListener('resize', () => { if (this.id === null) this.rest(); });
    this.rest();
  }
  // Medidas del juego, no de la ventana: en la compu el juego va centrado y es más angosto
  size() { return [this.zone.clientWidth || innerWidth, this.zone.clientHeight || innerHeight, this.el.offsetWidth / 2 || 64]; }
  local(e) { const b = this.zone.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }
  rest() {
    const [w, h, r] = this.size();
    this.cx = Math.max(r + 14, Math.min(w - r - 14, this.at * w));
    this.cy = h - r - 34;
    this.draw();
  }
  release() { this.id = null; this.x = this.y = 0; this.el.classList.remove('on'); this.rest(); }
  move(e) {
    const [w, h, r] = this.size(), [px, py] = this.local(e);
    let dx = px - this.cx, dy = py - this.cy;
    const d = Math.hypot(dx, dy);
    // Si el dedo se va lejos, la base lo sigue: nunca se pierde el control
    if (d > r * 1.5) { const k = 1 - (r * 1.5) / d; this.cx += dx * k; this.cy += dy * k; dx = px - this.cx; dy = py - this.cy; }
    // Pegado a un borde el dedo tiene menos lugar: ahí el recorrido se acorta para poder llegar al máximo
    const room = (v, c, size) => Math.max(26, Math.min(r, (v < 0 ? c : size - c) - 6));
    let nx = dx / room(dx, this.cx, w), ny = dy / room(dy, this.cy, h);
    const n = Math.hypot(nx, ny);
    if (n > 1) { nx /= n; ny /= n; }
    const dead = (v) => (Math.abs(v) < 0.08 ? 0 : (v - Math.sign(v) * 0.08) / 0.92);
    this.x = dead(nx); this.y = dead(-ny);
    this.draw(nx, ny);
  }
  draw(nx = 0, ny = 0) {
    const r = this.size()[2], n = Math.hypot(nx, ny);
    this.el.style.transform = `translate(${this.cx}px,${this.cy}px) translate(-50%,-50%)`;
    this.knob.style.transform = `translate(-50%,-50%) translate(${nx * r}px,${ny * r}px)`;
    // El pulgar tapa la perilla: la marca del borde muestra para dónde y cuánto empujás
    this.rim.style.transform = `rotate(${Math.atan2(ny, nx)}rad)`;
    this.rim.style.opacity = n < 0.08 ? 0 : 0.35 + 0.65 * n;
  }
  // Devuelve [giro, subida]; invertir solo cambia lo vertical
  read() {
    const x = curve(this.x, save.sens), y = curve(this.y, save.sens);
    return [x, save.invert ? -y : y];
  }
}
