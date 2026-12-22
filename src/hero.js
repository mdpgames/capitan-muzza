// Capitán Muzza, modelado según la hoja de personaje de Codex (arte/heroe-referencia.png).
// Se arma parado: pies en y=0, frente hacia +z, izquierda hacia +x. Mide unas 2 unidades.
import * as THREE from 'three';
import { Mesher, C, vertexMat } from './psx.js';
import { TEX } from './textures.js';

const G = C('#2f9a3c'), G2 = C('#237a2f'), Y = C('#ffc21a'), Y2 = C('#e09f0c'), R = C('#d3261f'), SKIN = C('#f0ae7c'), SKIN2 = C('#dc9464'), K = C('#1d1a1e'), W = C('#fff6e4');

const part = (fn, mat) => { const m = new Mesher(); fn(m); return m.mesh(mat); };
export const Pose = Object.freeze({ FLY: 'fly', STAND: 'stand', CRASH: 'crash', PROUD: 'proud' });

// Ángulos por pose: [x, y, z] de cada articulación
const POSES = {
  fly: { body: [1.42, 0, 0], armR: [-3.0, 0, 0.12], elbR: [-0.1, 0, 0], armL: [0.5, 0, 1.2], elbL: [1.9, 0, 0.1], legR: [0.05, 0, -0.04], kneeR: [0.12, 0, 0], legL: [-0.28, 0, 0.06], kneeL: [0.75, 0, 0], head: [-1.05, 0, 0] },
  stand: { body: [0, 0, 0], armR: [0.1, 0, -0.55], elbR: [-1.45, 0, 1.3], armL: [-0.2, 0, 1.0], elbL: [-1.9, 0, 0.5], legR: [0, 0, -0.16], kneeR: [0, 0, 0], legL: [0, 0, 0.16], kneeL: [0, 0, 0], head: [0, 0, 0] },
  crash: { body: [0.2, 0, 0], armR: [-1.6, 0, -1.2], elbR: [-0.5, 0, 0], armL: [-1.4, 0, 1.4], elbL: [-0.6, 0, 0], legR: [-0.9, 0, -0.5], kneeR: [0.7, 0, 0], legL: [-0.4, 0, 0.6], kneeL: [1.0, 0, 0], head: [-0.4, 0, 0.3] },
  proud: { body: [0, 0, 0], armR: [-2.9, 0, -0.35], elbR: [-0.15, 0, 0], armL: [-0.2, 0, 1.0], elbL: [-1.9, 0, 0.5], legR: [0, 0, -0.16], kneeR: [0, 0, 0], legL: [0, 0, 0.16], kneeL: [0, 0, 0], head: [-0.15, 0, 0] },
};

export function pizzaMesh(size = 1) {
  const g = new THREE.Group();
  const m = new Mesher(), crust = C('#c97b32'), crust2 = C('#e09a48');
  m.loft([[-0.06, 0.92, 0.92, 0, 0, crust], [0.02, 1, 1, 0, 0, crust], [0.09, 0.97, 0.97, 0, 0, crust2], [0.08, 0.84, 0.84, 0, 0, crust2]], 10);
  g.add(m.mesh(vertexMat()));
  const top = new THREE.Mesh(new THREE.CircleGeometry(0.9, 10), new THREE.MeshLambertMaterial({ map: TEX.pizza, emissive: 0x332200 }));
  top.rotation.x = -Math.PI / 2; top.position.y = 0.1;
  g.add(top);
  const under = new THREE.Mesh(new THREE.CircleGeometry(0.92, 10), new THREE.MeshLambertMaterial({ color: 0xc97b32 }));
  under.rotation.x = Math.PI / 2; under.position.y = -0.06;
  g.add(under);
  g.scale.setScalar(size);
  return g;
}

export class Hero {
  constructor({ ghost = 0 } = {}) {
    const mat = vertexMat();
    this.root = new THREE.Group();
    const J = (this.j = {});
    const joint = (name, parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return (J[name] = g); };
    const body = joint('body', this.root, 0, 0, 0);
    const hip = 1.0;
    this.hip = hip;

    // Torso ancho arriba y angosto en la cintura
    body.add(part((m) => {
      m.loft([[-0.17, 0.08, 0.1, 0, 0, Y2], [-0.06, 0.2, 0.15, 0, 0, Y], [0.06, 0.21, 0.155, 0, 0, Y], [0.07, 0.225, 0.17, 0, 0, R], [0.14, 0.225, 0.17, 0, 0, R], [0.15, 0.2, 0.145, 0, 0, G], [0.3, 0.27, 0.17, 0, 0, G2], [0.46, 0.38, 0.23, 0, 0.02, G], [0.62, 0.41, 0.22, 0, 0, G], [0.72, 0.3, 0.16, 0, -0.01, G], [0.76, 0.13, 0.12, 0, 0, G]], 8, Math.PI / 8);
      m.loft([[0.7, 0.13, 0.12, 0, 0.01, SKIN2], [0.86, 0.115, 0.115, 0, 0.03, SKIN2]], 6);
      // Cuello de la capa
      m.box(0.25, 0.74, -0.02, 0.13, 0.045, 0.17, 0, R); m.box(-0.25, 0.74, -0.02, 0.13, 0.045, 0.17, 0, R);
    }, mat));
    const emblem = new THREE.Mesh(new THREE.CircleGeometry(0.185, 10), new THREE.MeshLambertMaterial({ map: TEX.emblem, side: THREE.DoubleSide }));
    emblem.position.set(0, 0.5, 0.252); emblem.rotation.x = -0.06;
    body.add(emblem);

    // Cabeza: mandíbula enorme, jopo y bigote
    const head = joint('head', body, 0, 0.84, 0.03);
    head.add(part((m) => {
      m.loft([[-0.03, 0.12, 0.1, 0, 0.06, SKIN2], [0.05, 0.175, 0.17, 0, 0.04, SKIN], [0.15, 0.165, 0.165, 0, 0.02, SKIN], [0.33, 0.165, 0.165, 0, 0, SKIN], [0.38, 0.12, 0.12, 0, -0.01, SKIN]], 8, Math.PI / 8);
      m.box(0, 0.18, 0.2, 0.03, 0.045, 0.04, 0, SKIN2);                                   // nariz
      m.box(0.17, 0.2, 0, 0.022, 0.05, 0.03, 0, SKIN2); m.box(-0.17, 0.2, 0, 0.022, 0.05, 0.03, 0, SKIN2);
      for (const s of [-1, 1]) {
        m.box(s * 0.07, 0.235, 0.152, 0.04, 0.025, 0.012, 0, W);
        m.box(s * 0.058, 0.232, 0.166, 0.014, 0.022, 0.006, 0, K);
        // Ceja inclinada y mitad del bigote
        m.quad([s * 0.02, 0.255, 0.18], [s * 0.125, 0.29, 0.16], [s * 0.125, 0.325, 0.155], [s * 0.02, 0.285, 0.175], K);
        m.quad([s * 0.125, 0.29, 0.16], [s * 0.02, 0.255, 0.18], [s * 0.02, 0.285, 0.175], [s * 0.125, 0.325, 0.155], K);
        m.loft([[0.075, 0.05, 0.025, s * 0.085, 0.19, K], [0.115, 0.075, 0.035, s * 0.07, 0.195, K], [0.145, 0.03, 0.02, s * 0.03, 0.2, K]], 5);
        m.box(s * 0.165, 0.12, 0.165, 0.028, 0.022, 0.02, 0, K);
        m.box(s * 0.185, 0.15, 0.155, 0.016, 0.022, 0.016, 0, K);
        m.box(s * 0.165, 0.26, 0.05, 0.014, 0.07, 0.03, 0, K);                            // patillas
      }
      m.loft([[0.13, 0.15, 0.1, 0, -0.1, K], [0.25, 0.185, 0.16, 0, -0.05, K], [0.38, 0.185, 0.18, 0, -0.01, K], [0.44, 0.12, 0.13, 0, 0, K]], 7);
      m.loft([[0.36, 0.11, 0.09, 0.03, 0.11, K], [0.46, 0.12, 0.11, 0.04, 0.16, K], [0.56, 0.09, 0.09, 0.05, 0.23, K], [0.6, 0.04, 0.04, 0.05, 0.27, K]], 6);
    }, mat));

    for (const [side, s] of [['L', 1], ['R', -1]]) {
      const arm = joint('arm' + side, body, s * 0.42, 0.62, 0);
      arm.add(part((m) => m.loft([[-0.34, 0.075, 0.08, 0, 0, G2], [-0.2, 0.115, 0.115, 0, 0, G], [-0.06, 0.125, 0.13, 0, 0, G], [0.06, 0.13, 0.13, 0, 0, G], [0.13, 0.07, 0.08, 0, 0, G]], 6), mat));
      const elb = joint('elb' + side, arm, 0, -0.34, 0);
      elb.add(part((m) => {
        m.loft([[-0.3, 0.06, 0.07, 0, 0, Y2], [-0.1, 0.095, 0.1, 0, 0, Y], [-0.07, 0.115, 0.115, 0, 0, Y], [-0.06, 0.09, 0.095, 0, 0, G], [0.04, 0.08, 0.085, 0, 0, G2]], 6);
        if (s < 0) m.loft([[-0.47, 0.08, 0.075, 0, 0, Y2], [-0.42, 0.105, 0.1, 0, 0, Y], [-0.3, 0.095, 0.09, 0, 0, Y], [-0.27, 0.06, 0.06, 0, 0, Y]], 6, Math.PI / 6);
        else { m.box(0, -0.37, 0, 0.09, 0.07, 0.035, 0, Y); m.box(-0.1, -0.33, 0.02, 0.03, 0.05, 0.03, 0, Y2); }
      }, mat));
      const leg = joint('leg' + side, body, s * 0.125, -0.06, 0);
      leg.add(part((m) => m.loft([[-0.46, 0.085, 0.095, 0, 0, G2], [-0.25, 0.135, 0.145, 0, 0, G], [-0.05, 0.14, 0.15, 0, 0, G], [0.04, 0.09, 0.12, 0, 0, Y]], 6), mat));
      const knee = joint('knee' + side, leg, 0, -0.46, 0);
      knee.add(part((m) => {
        m.loft([[-0.44, 0.07, 0.08, 0, 0, Y2], [-0.2, 0.1, 0.11, 0, -0.01, Y], [-0.13, 0.125, 0.13, 0, -0.01, Y], [-0.12, 0.095, 0.105, 0, -0.01, G], [0.04, 0.085, 0.095, 0, 0, G2]], 6);
        m.box(0, -0.44, 0.07, 0.075, 0.05, 0.15, 0, Y2);
      }, mat));
    }

    // Bandeja en la mano izquierda: ahí se apilan las cajas de pizza
    this.tray = new THREE.Group();
    this.root.add(this.tray);
    this.hand = new THREE.Object3D(); this.hand.position.set(0, -0.45, 0); J.elbL.add(this.hand);
    this.boxes = [];
    this.makeCape(body);
    this.pose = 'stand';
    this.setPose('stand', 1);
    this.time = 0;
    if (ghost) this.root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = new THREE.MeshBasicMaterial({ color: ghost, transparent: true, opacity: 0.42, depthWrite: false, side: o.material.side });
    });
    this.ghost = ghost;
  }
  makeCape(body) {
    const NX = 6, NY = 8;
    this.capeN = [NX, NY];
    const g = new THREE.PlaneGeometry(1, 1, NX, NY);
    this.cape = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: TEX.cloth, side: THREE.DoubleSide, flatShading: true }));
    this.cape.frustumCulled = false;
    body.add(this.cape);
    this.updateCape(0, 0.4, 0);
  }
  updateCape(t, wind, sway) {
    const [NX, NY] = this.capeN, p = this.cape.geometry.attributes.position;
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
      const u = i / NX - 0.5, v = j / NY, w = 0.62 + v * 0.55;
      const wave = Math.sin(t * (5 + wind * 6) - v * 6 + u * 3) * 0.09 * v * (0.4 + wind) + Math.sin(t * 7.3 - v * 9 + u * 8) * 0.03 * v;
      p.setXYZ(j * (NX + 1) + i, u * w + sway * v * v * 0.6, 0.74 - v * 1.45, -0.2 - v * (0.1 + wind * 0.12) - wave + Math.abs(u) * 0.16 * (1 - v));
    }
    p.needsUpdate = true;
  }
  // Pizza entera para el menú, o pila de cajas durante el nivel
  showPizza(size = 0.5) { this.clearTray(); const p = pizzaMesh(size); p.position.set(0.05, 0.2, 0.05); this.tray.add(p); this.menuPizza = p; }
  toss() { if (!(this.flip > 0)) { this.flip = 1; return true; } return false; }
  clearTray() { this.tray.clear(); this.boxes = []; this.menuPizza = null; }
  setBoxes(n) {
    while (this.boxes.length < n) {
      const b = new THREE.Group(), m = new Mesher();
      m.box(0, 0, 0, 0.3, 0.05, 0.3, 0, C('#d9a566'));
      b.add(m.mesh(vertexMat()));
      const lid = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshLambertMaterial({ map: TEX.boxlid }));
      lid.rotation.x = -Math.PI / 2; lid.position.y = 0.052; b.add(lid);
      b.scale.setScalar(0.01); b.userData.turn = (this.boxes.length * 2.4) % 0.5 - 0.25;
      this.tray.add(b); this.boxes.push(b);
    }
  }
  setPose(name, k = 0.15) {
    this.pose = name;
    const P = POSES[name];
    for (const n in P) {
      const r = this.j[n].rotation;
      r.x += (P[n][0] - r.x) * k; r.y += (P[n][1] - r.y) * k; r.z += (P[n][2] - r.z) * k;
    }
    // Parado: pies en el piso. Volando: el centro del cuerpo queda en el origen.
    const y = name === 'stand' || name === 'proud' ? this.hip - 0.03 : 0, z = name === 'fly' ? -0.25 : 0;
    this.j.body.position.y += (y - this.j.body.position.y) * k;
    this.j.body.position.z += (z - this.j.body.position.z) * k;
  }
  update(dt, { pose = this.pose, sx = 0, sy = 0, wind = 1 } = {}) {
    this.time += dt;
    this.setPose(pose, 1 - Math.exp(-dt * 10));
    const t = this.time;
    if (pose === 'fly') this.j.legL.rotation.x += Math.sin(t * 3) * 0.02;
    if (pose === 'crash') this.j.body.rotation.y = t * 9; else this.j.body.rotation.y *= 0.8;
    if (pose === 'stand') this.j.body.position.y += Math.sin(t * 2) * 0.004;
    this.updateCape(t, wind, sx * 0.5);
    // La pila siempre mira para arriba, aunque el cuerpo gire
    this.root.updateWorldMatrix(true, true);
    this.hand.getWorldPosition(this.tray.position);
    this.root.worldToLocal(this.tray.position);
    this.tray.position.y += 0.06;
    this.tray.rotation.set(-this.root.rotation.x * 0.6, pose === 'stand' ? 0 : 0, -this.root.rotation.z * 0.6);
    if (this.menuPizza) { // inclinada: se ve el queso. Al revolearla gira en el aire
      const was = this.flip || 0; this.flip = Math.max(0, was - dt / 0.8);
      const k = 1 - this.flip, up = this.flip > 0 ? 4 * k * (1 - k) : 0;
      this.menuPizza.position.y = 0.2 + up * 0.42; this.menuPizza.rotation.set(0.62 + (this.flip > 0 ? k * 6.283 : 0), Math.sin(t * 0.8) * 0.4, 0);
      if (was > 0 && !this.flip) { this.squash = 1; this.onCatch?.(); }
      this.squash = Math.max(0, (this.squash || 0) - dt * 4); this.root.scale.set(1 + this.squash * 0.05, 1 - Math.sin(this.squash * 3.14) * 0.07, 1 + this.squash * 0.05);
    }
    this.boxes.forEach((b, i) => {
      const s = b.scale.x + (1 - b.scale.x) * Math.min(1, dt * 9);
      b.scale.setScalar(s);
      const lean = i * i * 0.0022;
      b.position.set(sx * lean * 3 + Math.sin(t * 5 + i * 0.5) * 0.004 * i, 0.03 + i * 0.105, Math.sin(t * 4 + i * 0.7) * 0.003 * i - lean * 0.6);
      b.rotation.y = b.userData.turn;
    });
  }
}
