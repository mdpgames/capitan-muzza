// Juice: todo lo que hace que cada acción se sienta. Solo dibujo y sonido, nunca toca el motor.
// Regla: el efecto es más grande cuanto más importa lo que pasó, y nada tapa el camino.
// Con Efectos apagado no hay temblor, líneas de velocidad, golpes de cámara ni pausas de impacto.
import * as THREE from 'three';
import { C } from './psx.js';
import { MAX_BOOST } from './sim.js';

const YELLOW = C('#ffd21f').clone(), CREAM = C('#fff6e4').clone();
const STREAKS = 34, TRAIL = 20, WAVES = 6;
const ease = (k) => 1 - (1 - k) ** 3;

export class Juice {
  constructor(world, fx) {
    this.world = world; this.fx = fx;
    this.trauma = 0; this.punch = 0; this.stop = 0; this.rush = 0;  // temblor, golpe de lente, pausa, velocidad
    this.st = 0; this.sv = 0; this.spin = 0; this.gold = 0; this.t = 0; this.dust = 0; this.nearOn = false; this.nearWait = 0;
    const root = this.root = new THREE.Group(); world.root.add(root);
    // Líneas de velocidad: solo en los costados, el centro queda limpio
    this.sMat = new THREE.MeshBasicMaterial({ color: '#fff6e4', transparent: true, opacity: 0, depthWrite: false, fog: false });
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.035, 0.035, 3.2), this.sMat, STREAKS);
    this.streaks.frustumCulled = false; this.streaks.matrixAutoUpdate = false; root.add(this.streaks);
    this.sList = Array.from({ length: STREAKS }, (_, i) => ({ a: i * 2.4, r: 3.6 + ((i * 7) % 10) * 0.45, z: -(i * 1.9) % 60 }));
    // Estelas de las botas
    this.trails = [-1, 1].map((side) => {
      const g = new THREE.BufferGeometry(), idx = [], col = new Float32Array(TRAIL * 8);
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 4));
      for (let i = 0; i < TRAIL - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      m.frustumCulled = false; root.add(m);
      return { side, m, pts: [] };
    });
    // Ondas de impacto
    const wg = new THREE.TorusGeometry(1, 0.05, 4, 20);
    this.waves = Array.from({ length: WAVES }, () => { const m = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false })); m.visible = false; root.add(m); return { m, k: 1, size: 1, len: 1 }; });
    this.wAt = 0; this.o = new THREE.Object3D(); this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
  }
  shake(v) { this.trauma = Math.min(1, this.trauma + v); }
  kick(v) { this.punch = Math.max(this.punch, v); }          // abre la lente y vuelve
  freeze(s) { if (this.fx) this.stop = Math.max(this.stop, s); }
  stretch(v) { this.sv += v; }                                 // + estira, − aplasta
  roll() { this.spin = 1; }
  wave(p, yaw, size, color, len = 0.45, flat = false) {
    const w = this.waves[this.wAt++ % WAVES];
    w.m.position.set(p[0], p[1], p[2]); w.m.rotation.set(flat ? Math.PI / 2 : 0, flat ? 0 : yaw, 0);
    w.m.material.color.set(color); w.k = 0; w.size = size; w.len = len; w.m.visible = true;
  }
  // Lo que le pasa al cuerpo del héroe
  hero(dt, root) {
    this.sv += (-this.st * 260 - this.sv * 15) * dt; this.st += this.sv * dt;
    const s = Math.max(-0.35, Math.min(0.5, this.st));
    root.scale.set(1 - s * 0.45, 1 - s * 0.45, 1 + s);
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt / 0.75); root.rotation.z += ease(1 - this.spin) * Math.PI * 2; }
  }
  // Mientras vuela: roce con el piso o el agua, y casi choques
  flight(dt, sim, onNear) {
    const { world } = this, sea = Math.hypot(sim.x, sim.z) > sim.level.radius;
    this.dust -= dt;
    if (sim.y < (sea ? 5.5 : 3.4) && this.dust < 0) {
      this.dust = 0.05;
      world.burst(sim.x - Math.sin(sim.yaw) * 1.5, sea ? -0.9 : 0.25, sim.z - Math.cos(sim.yaw) * 1.5, sea ? ['#ffffff', '#c8f4ff'] : ['#d8c8a0', '#b8a888'], 3, 4.5, 0.55);
    }
    // Roce: chispas del lado donde está lo que casi toca, más cuanto más cerca
    if (sim.graze && (this.spark = (this.spark || 0) - dt) < 0) {
      this.spark = sim.graze === 1 ? 0.03 : 0.08;
      const rx = -Math.cos(sim.yaw), rz = Math.sin(sim.yaw), hit = [[1, 0], [-1, 0], [0, -1], [0, 1]].find(([a, b]) => sim.hitStatic(sim.x + rx * a * 2, sim.y + b * 2, sim.z + rz * a * 2, 2)) || [0, 0];
      world.burst(sim.x + rx * hit[0], sim.y + hit[1] * 0.9, sim.z + rz * hit[0], ['#fff6e4', '#ffd21f'], sim.graze === 1 ? 3 : 1, 6, 0.35);
    }
    this.nearWait -= dt;
    if ((this.skip = !this.skip)) return; // cuadro por medio alcanza
    const near = sim.safe <= 0 && sim.near(1.5);
    if (this.nearOn && !near && this.nearWait < 0) { this.nearWait = 0.7; onNear(); }
    this.nearOn = near;
  }
  camera(dt, cam) {
    this.t += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.7); this.punch *= Math.exp(-dt * 5);
    if (!this.fx) return 0;
    // Temblor suave (senos), no al azar: se siente y no marea
    const s = this.trauma ** 2, t = this.t;
    cam.position.x += Math.sin(t * 61) * s * 0.5; cam.position.y += Math.sin(t * 73 + 2) * s * 0.45;
    cam.rotateZ(Math.sin(t * 47 + 1) * s * 0.07);
    return this.punch;
  }
  update(dt, cam, sim, root, flying) {
    const fast = flying ? sim.boost / (sim.level.speed * MAX_BOOST) : 0; // 0 a 1: cuánto impulso lleva
    const dive = flying ? Math.max(0, -sim.pitch) : 0, turn = flying ? Math.abs(sim.sx) : 0;
    this.rush = Math.max(this.rush * Math.exp(-dt * 2.2), Math.min(1, Math.max(dive * 1.1, (fast - 0.15) * 1.15)));
    const show = this.fx && flying ? this.rush : 0;
    this.sMat.opacity = show * 0.6; this.streaks.visible = show > 0.03;
    if (this.streaks.visible) {
      cam.updateMatrixWorld(); this.streaks.matrix.copy(cam.matrixWorld);
      this.sList.forEach((q, i) => {
        q.z += dt * (95 + fast * 70); if (q.z > -1) { q.z -= 60; q.a += 1.7; }
        this.o.position.set(Math.cos(q.a) * q.r * 0.8, Math.sin(q.a) * q.r * 1.35, q.z); this.o.updateMatrix(); this.streaks.setMatrixAt(i, this.o.matrix);
      });
      this.streaks.instanceMatrix.needsUpdate = true;
    }
    this.gold = Math.max(0, this.gold - dt);
    const power = Math.min(1, 0.12 + turn * 0.45 + dive * 0.7 + this.rush * 0.5 + (this.gold > 0 ? 0.6 : 0)), c = this.gold > 0 ? YELLOW : CREAM;
    root.updateWorldMatrix(true, false);
    for (const q of this.trails) {
      q.m.visible = flying;
      if (!flying) { q.pts.length = 0; continue; }
      if (dt > 0) { const e = q.pts.length >= TRAIL ? q.pts.pop() : { p: new THREE.Vector3() }; root.localToWorld(e.p.set(q.side * 0.2, 0, -1.25)); e.a = power; q.pts.unshift(e); }
      const pos = q.m.geometry.attributes.position, col = q.m.geometry.attributes.color;
      for (let i = 0; i < TRAIL; i++) {
        const e = q.pts[Math.min(i, q.pts.length - 1)], n = q.pts[Math.min(i + 1, q.pts.length - 1)];
        if (!e) break;
        const k = 1 - i / (TRAIL - 1), wide = 0.11 * k * (0.5 + e.a);
        this.v.copy(n.p).sub(e.p).cross(this.w.copy(cam.position).sub(e.p)).normalize().multiplyScalar(wide);
        pos.setXYZ(i * 2, e.p.x + this.v.x, e.p.y + this.v.y, e.p.z + this.v.z); pos.setXYZ(i * 2 + 1, e.p.x - this.v.x, e.p.y - this.v.y, e.p.z - this.v.z);
        for (const j of [0, 1]) col.setXYZW(i * 2 + j, c.r, c.g, c.b, k * e.a * 0.8);
      }
      pos.needsUpdate = col.needsUpdate = true;
    }
    for (const w of this.waves) {
      if (!w.m.visible) continue;
      w.k += dt / w.len; if (w.k >= 1) { w.m.visible = false; continue; }
      w.m.scale.setScalar(0.5 + ease(w.k) * w.size); w.m.material.opacity = (1 - w.k) * 0.9;
    }
  }
}
