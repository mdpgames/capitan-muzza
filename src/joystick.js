// Joystick siempre visible abajo. Se toca en cualquier parte y salta a ese lado; ahí se queda.
import { save, persist } from './store.js';

// Curva de respuesta: suave cerca del centro para corregir de a poco, y el giro máximo intacto en la punta.
// Va acá y no en el motor: así las sombras, la Carrera y los 100 niveles validados no cambian.
// sens 0 = exponente 2,5 (muy suave, sin trabarse) · 0,5 = 1,75 · 1 = 1 (pareja, como era al principio)
export const curve = (v, sens) => Math.sign(v) * Math.abs(v) ** (2.5 - 1.5 * sens);

export class Joystick {
  constructor(zone, el) {
    this.el = el; this.knob = el.firstElementChild;
    this.x = 0; this.y = 0; this.id = null; this.keys = new Set(); this.used = false;
    this.side = save.side || 0; // -1 izquierda, 0 centro, 1 derecha
    zone.addEventListener('pointerdown', (e) => {
      if (this.id !== null || e.target.closest('button')) return;
      e.preventDefault();
      this.id = e.pointerId; this.used = true;
      try { zone.setPointerCapture(e.pointerId); } catch { /* puntero sintético */ }
      const [w, h, r] = this.size();
      this.cx = Math.max(r + 8, Math.min(w - r - 8, e.clientX));
      this.cy = Math.max(h * 0.6, Math.min(h - r - 14, e.clientY));
      const k = this.cx / w;
      this.side = k < 0.38 ? -1 : k > 0.62 ? 1 : 0;
      if (save.side !== this.side) { save.side = this.side; persist(); }
      this.el.classList.add('on');
      this.move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === this.id) this.move(e); });
    const up = (e) => { if (e.pointerId === this.id) this.release(); };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up); zone.addEventListener('lostpointercapture', up);
    // Teclado, para probar en la compu
    const K = { ArrowLeft: 'l', a: 'l', ArrowRight: 'r', d: 'r', ArrowUp: 'u', w: 'u', ArrowDown: 'd', s: 'd' };
    addEventListener('keydown', (e) => { if (K[e.key] && e.target.tagName !== 'INPUT') { this.keys.add(K[e.key]); this.used = true; } });
    addEventListener('keyup', (e) => this.keys.delete(K[e.key]));
    addEventListener('blur', () => { this.keys.clear(); this.release(); });
    addEventListener('resize', () => this.rest());
    this.rest();
  }
  size() { return [innerWidth, innerHeight, this.el.offsetWidth / 2 || 62]; }
  rest() {
    const [w, h, r] = this.size();
    this.cx = this.side < 0 ? r + 22 : this.side > 0 ? w - r - 22 : w / 2;
    this.cy = h - r - 34;
    this.draw();
  }
  release() { this.id = null; this.x = this.y = 0; this.el.classList.remove('on'); this.rest(); }
  move(e) {
    const r = this.size()[2]; // recorrido: todo el radio de la base
    let dx = e.clientX - this.cx, dy = e.clientY - this.cy, d = Math.hypot(dx, dy);
    // Si el dedo se va lejos, la base lo sigue: nunca se pierde el control
    if (d > r * 1.5) { const [w] = this.size(), k = 1 - (r * 1.5) / d; this.cx = Math.max(r, Math.min(w - r, this.cx + dx * k)); dx = e.clientX - this.cx; d = Math.hypot(dx, dy); }
    const k = d > r ? r / d : 1;
    dx *= k; dy *= k;
    const dead = (v) => (Math.abs(v) < 0.08 ? 0 : (v - Math.sign(v) * 0.08) / 0.92);
    this.x = dead(dx / r); this.y = dead(-dy / r);
    this.draw(dx, dy);
  }
  draw(dx = 0, dy = 0) {
    this.el.style.transform = `translate(${this.cx}px,${this.cy}px) translate(-50%,-50%)`;
    this.knob.style.transform = `translate(-50%,-50%) translate(${dx}px,${dy}px)`;
  }
  // Devuelve [giro, subida]; invertir solo cambia lo vertical
  read() {
    let { x, y } = this;
    if (this.keys.size) { const k = this.keys; x = (k.has('r') ? 1 : 0) - (k.has('l') ? 1 : 0); y = (k.has('u') ? 1 : 0) - (k.has('d') ? 1 : 0); }
    x = curve(x, save.sens); y = curve(y, save.sens);
    return [x, save.invert ? -y : y];
  }
}
