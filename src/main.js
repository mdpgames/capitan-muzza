import './psx.js';
import * as THREE from 'three';
import { loadTextures, TEX, skyTexture } from './textures.js';
import { Hero } from './hero.js';
import { World } from './world.js';
import { MAX_BOOST, Sim, Phase, Ev, STEP, heatAt, coldAt, result, ringPos, trackAt, trackFits, trackTime, pizzaTimes, wrap } from './sim.js';
import { getLevel, LEVELS, dayKey } from './levels.js';
import { hashText } from './rng.js';
import { frontOf, toWorld } from './hazards.js';
import { Joystick } from './joystick.js';
import { save, persist, addResult } from './store.js';
import * as audio from './audio.js';
import * as ui from './ui.js';
import { Link, makeCode } from './net.js';
import { Mesher, C } from './psx.js';
import { Juice } from './juice.js';

const { play } = audio;
const State = Object.freeze({ MENU: 'menu', COUNT: 'count', FLY: 'fly', PAUSE: 'pause', END: 'end' });
const Mode = Object.freeze({ LEVEL: 'level', DAY: 'day', DUEL: 'duel' });
const $ = (s) => document.querySelector(s);
const canvas = $('#c'), mark = $('#mark');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const camera = new THREE.PerspectiveCamera(78, 0.5, 0.5, 900);
let state = State.MENU, scene, menuScene, joy, game = null, last = 0, link = null, duel = null;

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  // Baja resolución a propósito: 360 pixeles de ancho estirados sin suavizar
  const rw = 360, rh = Math.min(820, Math.round((rw * h) / w));
  renderer.setPixelRatio(1); renderer.setSize(rw, rh, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---- Menú ----
function buildMenu() {
  menuScene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff1cf', 2.4); sun.position.set(-0.6, 1, 1.2);
  menuScene.add(sun, new THREE.AmbientLight('#8fb2c4', 2.1));
  menuScene.fog = new THREE.Fog('#a9dfe2', 30, 170);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 16, 10), new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false })); sky.rotation.y = 2; menuScene.add(sky);
  const roof = new Mesher(), wall = new Mesher(), walls = [new Mesher(), new Mesher(), new Mesher()], w = C('#ffffff');
  roof.box(0, -6, -0.6, 3.2, 6, 2.6, 0, w, 6, 'top');
  wall.box(0, -6.15, -0.6, 3.4, 6, 2.8, 0, w, 5, 'sides top');
  for (let i = 0; i < 26; i++) { const a = (i * 2.4) % 6.28, r = 24 + (i * 7) % 62, x = Math.sin(a) * r, z = -22 - Math.abs(Math.cos(a)) * r, h = 5 + (i * 13) % 13; walls[i % 3].box(x, h - 24, z, 5, h, 5, i, w, 9); }
  const M = (t) => new THREE.MeshLambertMaterial({ map: TEX[t], vertexColors: true });
  menuScene.add(roof.mesh(M('roof')), wall.mesh(M('fBrick')), walls[0].mesh(M('fCream')), walls[1].mesh(M('fPink')), walls[2].mesh(M('fPastel')));
  const seaTex = TEX.sea.clone(); seaTex.repeat.set(40, 40); seaTex.needsUpdate = true;
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), new THREE.MeshBasicMaterial({ map: seaTex, color: '#4fb6c4' })); sea.rotation.x = -Math.PI / 2; sea.position.y = -24; menuScene.add(sea);
  const hero = new Hero(); hero.showPizza(0.4); hero.root.rotation.y = -0.22; menuScene.add(hero.root);
  hero.onCatch = () => { if (state === State.MENU) play.caught(); };
  menuScene.userData = { hero, next: 4 };
  // Tocar al héroe: revolea la pizza
  $('#game').addEventListener('pointerdown', (e) => { if (e.target === canvas && state === State.MENU && hero.toss()) { play.toss(); navigator.vibrate?.(10); } });
}
function drawMenu(dt, t) {
  const { hero } = menuScene.userData;
  if (t > menuScene.userData.next) { menuScene.userData.next = t + 6; if (save.fx) hero.toss(); }
  hero.update(dt, { pose: 'stand', wind: 0.75, sx: 0.55 });
  hero.j.head.rotation.y = Math.sin(t * 0.7) * 0.16;
  // Centrado entre el logo y el botón
  camera.fov = 40; camera.updateProjectionMatrix();
  camera.position.set(Math.sin(t * 0.3) * 0.4, 1.35, 6.9); camera.up.set(0, 1, 0); camera.lookAt(0.14, 1.27, 0);
  renderer.render(menuScene, camera);
}

// ---- Partida ----
function startGame(n, mode, { ghost = save.tracks[n] } = {}) {
  endGame();
  const level = getLevel(n);
  // Al rejugar vuela tu recorrido más rápido
  if (mode === Mode.DUEL || !trackFits(level, ghost)) ghost = null;
  const world = new World(level);
  scene = new THREE.Scene(); scene.fog = world.fog; scene.background = new THREE.Color(world.theme.fog);
  scene.add(world.root);
  const hero = new Hero(); hero.setPose('fly', 1); scene.add(hero.root);
  game = { n, mode, level, world, hero, sim: new Sim(level, { endless: mode === Mode.DUEL }), acc: 0, count: 3.2, shown: 4, camYaw: level.start.yaw, roll: 0, shake: 0, endT: 0, ghost: null, ghostTrack: ghost, ghostPizzas: ghost ? pizzaTimes(level, ghost) : [], hinted: false, day: mode === Mode.DAY ? dayKey() : null, look: new THREE.Vector3(), camPos: null };
  if (ghost || mode === Mode.DUEL) { game.ghost = new Hero({ ghost: '#a5ecff' }); game.ghost.setPose('fly', 1); scene.add(game.ghost.root); }
  ui.show(''); ui.hud(level.rings.length, { duel: mode === Mode.DUEL });
  ui.setTime(1, coldAt(level)); ui.clearFly();
  game.juice = new Juice(world, save.fx); game.fov = 78; ui.iris();
  $('#zone').hidden = false; joy.release(); joy.used = false;
  $('#hint').hidden = save.seen; if (!save.seen) { joy.at = 0.5; joy.rest(); }
  audio.setIntense(true);
  state = State.COUNT;
}
function endGame() {
  if (!game) return;
  game.world.dispose(); game = null; scene = null;
  mark.hidden = true; ui.hideHud(); ui.count(0); $('#zone').hidden = true; $('#hint').hidden = true;
  audio.setIntense(false); audio.setWind(0);
}
function toMenu() { endGame(); closeLink(); state = State.MENU; ui.menu(); }
const dayLevel = () => hashText('muzza ' + dayKey()) % LEVELS;

// Punto del mundo → punto de la pantalla
function onScreen(p) { const v = new THREE.Vector3(p[0], p[1], p[2]).project(camera); return [((v.x + 1) / 2) * canvas.clientWidth, ((1 - v.y) / 2) * canvas.clientHeight]; }
const buzz = (p) => navigator.vibrate?.(p);
const boostOf = (sim) => sim.boost / (sim.level.speed * MAX_BOOST);
// La regla del roce se cuenta con un edificio adelante, hasta que el jugador roce medio segundo
function grazeTip(sim) {
  if (save.grazed) return;
  if (sim.grazeT > 0.5) { save.grazed = true; persist(); return ui.tip(''); }
  const g = game, f = frontOf(sim.yaw);
  if (sim.t < (g.tipEnd || 0)) return;
  if (g.tipEnd) ui.tip('');
  if (sim.t < (g.tipEnd || 1) + (g.tipEnd ? 6 : 0) || sim.phase !== Phase.FLY) return;
  const ahead = sim.level.boxes.some((b) => { const dx = b.x - sim.x, dz = b.z - sim.z, d = Math.hypot(dx, dz); return b.y + b.hy > sim.y - 4 && d < 55 && d > 18 && (dx * f[0] + dz * f[1]) / d > 0.85; });
  if (ahead) { g.tipEnd = sim.t + 4; ui.tip('Pasá cerca de un edificio sin chocar para ir más rápido.'); }
}
function nearMiss() { const { juice: j, sim, world } = game; play.near(); buzz(12); j.kick(5); j.rush = Math.max(j.rush, 0.8); world.burst(sim.x, sim.y, sim.z, ['#ffffff', '#a5ecff'], 8, 9, 0.4); }
function handleEvents() {
  const { sim, world, juice } = game;
  for (const e of sim.events.splice(0)) {
    if (e.type === Ev.PIZZA) {
      const p = ringPos(game.level.rings[e.i], sim.t);
      world.burst(p[0], p[1], p[2], ['#ffd21f', '#fff6e4', '#d3261f'], 26, 15);
      juice.freeze(0.05); juice.kick(9); juice.rush = 1; juice.stretch(3.2); juice.wave(p, sim.yaw, 7, '#fff08a'); juice.wave(p, sim.yaw, 4.5, '#ffffff', 0.3);
      ui.flyPizza(...onScreen(p)); audio.setDrive(e.count / game.level.rings.length);
      game.hero.setBoxes(e.count); ui.setPizzas(e.count); if (game.ghostPizzas[e.count - 1]) ui.setGap(sim.t - game.ghostPizzas[e.count - 1]); play.pizza(e.count - 1); navigator.vibrate?.(18);
    } else if (e.type === Ev.GRAZE) { if (sim.t - (game.grazeAt ?? -9) > 0.6) { play.graze(); juice.kick(3); } game.grazeAt = sim.t; }
    else if (e.type === Ev.ALL) { play.all(); play.roll(); juice.roll(); juice.gold = 1e9; juice.kick(14); ui.allPizzas(); buzz([20, 40, 20, 40, 40]); world.burst(sim.x, sim.y, sim.z, ['#ffd21f', '#d3261f', '#2f9a3c', '#ffffff'], 40, 18, 1.3); }
    else if (e.type === Ev.CRASH) {
      world.burst(sim.x, sim.y, sim.z, ['#ffffff', '#ff8a1f', '#6a6a70'], 24, 14);
      ui.setLives(sim.lives); ui.flash(); play.crash(); audio.muffle(true); juice.freeze(0.11); juice.shake(1); juice.stretch(-7); juice.wave([sim.x, sim.y, sim.z], sim.yaw, 9, '#ffffff', 0.4); ui.pow(...onScreen([sim.x, sim.y, sim.z])); buzz([60, 30, 30]); game.hurt = true;
    } else if (e.type === Ev.DONE) finish();
    else if (e.type === Ev.LOST) {
      state = State.END; game.lost = true; play.lose(); hideControls();
      ui.lose(sim.count, sim.level.rings.length);
    }
  }
}
function hideControls() { $('#zone').hidden = true; ui.hideHud(); mark.hidden = true; audio.setWind(0); audio.setIntense(false); }
function finish() {
  const { sim, n, mode } = game;
  state = State.END; game.endT = 0; hideControls(); play.win();
  if (mode === Mode.DUEL) {
    duel.mine = (performance.now() - duel.t0) / 1000; link?.send({ t: 'end', time: duel.mine });
    game.after = duelResult;
    return;
  }
  const r = result(sim), gap = game.ghostTrack ? sim.t - trackTime(game.ghostTrack) : null, rival = gap == null ? null : gap < 0;
  const old = trackFits(game.level, save.tracks[n]) ? trackTime(save.tracks[n]) : Infinity;
  const best = addResult(n, r, sim.track, game.day, sim.t < old);
  game.after = () => ui.win({ r, n, best, day: !!game.day, rival, gap });
}

function step(dt) {
  const g = game, { sim, hero, world, juice } = g;
  // Pausa de impacto: todo casi se congela un instante (también el reloj)
  if (juice.stop > 0 && g.mode !== Mode.DUEL && state === State.FLY) { juice.stop -= dt; dt *= 0.06; }
  if (state === State.COUNT) {
    g.count -= dt;
    const c = Math.ceil(g.count);
    if (c !== g.shown && c <= 3) { g.shown = c; ui.count(Math.max(0, c)); if (c > 0) { play.count(); juice.kick(3); } }
    if (g.count <= 0) { state = State.FLY; play.go(); ui.count(0); juice.kick(24); juice.rush = 1; juice.stretch(6); juice.shake(0.35); buzz(30); juice.wave([sim.x, sim.y, sim.z], sim.yaw, 10, '#fff6e4', 0.5); if (duel) duel.t0 = performance.now(); }
  }
  if (state === State.FLY || (state === State.PAUSE && g.mode === Mode.DUEL)) {
    g.acc = Math.min(g.acc + dt, g.mode === Mode.DUEL ? 0.3 : 0.1);
    const [ix, iy] = state === State.PAUSE ? [0, 0] : auto ? auto(sim) : joy.read();
    while (g.acc >= STEP && (sim.phase === Phase.FLY || sim.phase === Phase.CRASH)) { g.acc -= STEP; g.px = sim.x; g.py = sim.y; g.pz = sim.z; sim.step(ix, iy); }
    handleEvents();
    if (!game) return;
    if (sim.phase === Phase.FLY) { juice.flight(dt, sim, nearMiss); if (g.hurt) { g.hurt = false; audio.muffle(false); } }
    if (state === State.FLY) { ui.setSpeed(sim.speed, sim.phase === Phase.FLY ? boostOf(sim) : 0); grazeTip(sim); }
    if (sim.phase !== Phase.DONE) ui.setTime(heatAt(g.level, sim.t), coldAt(g.level) - sim.t);
    if (!save.seen && joy.used && sim.t > 0.3) { $('#hint').hidden = true; save.seen = true; persist(); }
    if (g.mode === Mode.DUEL && link && sim.t - (g.sent || 0) > 0.1) { g.sent = sim.t; link.send({ t: 'pos', p: [sim.x, sim.y, sim.z, sim.yaw, sim.pitch].map((v) => Math.round(v * 100) / 100), c: sim.count }); }
  }
  const t = state === State.COUNT ? -g.count : sim.t + (g.freeze || 0);
  if (state === State.END) { g.endT += dt; g.freeze = g.endT; if (g.after && g.endT > 2) { const f = g.after; g.after = null; f(); } }
  if (state === State.PAUSE && g.mode !== Mode.DUEL) { renderer.render(scene, camera); return; }
  drawHero(dt, t);
  juice.update(dt, camera, sim, hero.root, state === State.FLY && sim.phase === Phase.FLY);
  world.update(t, dt, sim, camera);
  drawGhost(dt);
  if (state === State.FLY) drawMark(); else mark.hidden = true;
  renderer.render(scene, camera);
}

function drawHero(dt, t) {
  const g = game, { sim, hero } = g, root = hero.root, done = sim.phase === Phase.DONE;
  if (done) return drawDelivery(dt);
  // Entre dos pasos del motor se interpola, si no a 90 o 120 Hz tiembla
  const k = state === State.FLY && g.px !== undefined && sim.phase === Phase.FLY ? g.acc / STEP : 1;
  const x = g.px === undefined ? sim.x : g.px + (sim.x - g.px) * k, y = g.py === undefined ? sim.y : g.py + (sim.y - g.py) * k, z = g.pz === undefined ? sim.z : g.pz + (sim.z - g.pz) * k;
  const crash = sim.phase === Phase.CRASH || sim.phase === Phase.LOST;
  g.roll += (sim.sx * 0.85 - g.roll) * Math.min(1, dt * 8);
  root.position.set(x, y, z); root.rotation.order = 'YXZ'; root.rotation.set(-sim.pitch, sim.yaw, g.roll); g.juice.hero(dt, root);
  hero.update(dt, { pose: crash ? 'crash' : 'fly', sx: sim.sx, sy: sim.sy, wind: 1 });
  root.visible = !(sim.safe > 0 && Math.sin(sim.safe * 38) > 0.35);
  // Cámara: atrás y arriba, con el giro un poco demorado
  g.camYaw += wrap(sim.yaw - g.camYaw) * (1 - Math.exp(-dt * 5.5));
  const lift = 2.2 - sim.pitch * 2.2, back = 7, f = frontOf(g.camYaw);
  let cx = x - f[0] * back, cy = y + lift, cz = z - f[1] * back, lx = x + f[0] * 9, ly = y + 0.2 + Math.sin(sim.pitch) * 7, lz = z + f[1] * 9;
  if (state === State.COUNT) {
    // Durante el 3, 2, 1 la cámara da la vuelta desde la cara del héroe
    const q = Math.min(1, Math.max(0, (3.2 - g.count) / 2.5)), e = q * q * (3 - 2 * q), a = sim.yaw + Math.PI * (1 - e) * 1.0 + (1 - e) * 0.5, d = 4.6 + (back - 4.6) * e;
    cx = x - Math.sin(a) * d; cz = z - Math.cos(a) * d; cy = y + 0.6 + (lift - 0.6) * e;
    lx = x + f[0] * 9 * e; lz = z + f[1] * 9 * e; ly = y + 0.2 * e;
  }
  camera.position.set(cx, Math.max(0.9, cy), cz);
  camera.up.set(0, 1, 0); camera.lookAt(lx, ly, lz); camera.rotateZ(-g.roll * 0.16);
  // La lente se abre en picada y con cada golpe de velocidad
  const punch = g.juice.camera(dt, camera), wide = save.fx && state === State.FLY && !crash ? 78 + Math.max(0, -sim.pitch) * 11 - Math.max(0, sim.pitch) * 4 + boostOf(sim) * 15 : 78;
  g.fov += (wide - g.fov) * (1 - Math.exp(-dt * 4)); camera.fov = g.fov + punch; camera.updateProjectionMatrix();
  if (state === State.FLY) audio.setWind(crash ? 0.1 : 0.7, sim.pitch, crash ? 0 : boostOf(sim));
}
function drawDelivery(dt) {
  const g = game, { hero, level, world } = g, o = level.goal, [x, z] = toWorld(o, 0, 1.5), k = Math.min(1, g.endT / 0.7), root = hero.root;
  if (!g.from) g.from = root.position.clone();
  root.visible = true;
  root.position.set(g.from.x + (x - g.from.x) * k, g.from.y + (0.25 - g.from.y) * k * k, g.from.z + (z - g.from.z) * k);
  root.rotation.set(0, o.yaw + Math.PI * k, 0);
  g.juice.hero(dt, root); hero.update(dt, { pose: k < 0.6 ? 'fly' : 'proud', wind: 0.6 });
  if (k >= 1 && !g.party) { g.party = 1; play.land(); buzz(40); g.juice.stretch(-5); g.juice.shake(0.6); g.juice.wave([x, 0.3, z], 0, 6, '#fff6e4', 0.5, true); world.burst(x, 0.3, z, ['#d8c8a0', '#fff6e4'], 16, 9, 0.6); for (const s of [-1, 1]) { const [px, pz] = toWorld(o, s * 4, 4); world.burst(px, 1, pz, ['#ffd21f', '#d3261f', '#2f9a3c', '#ffffff'], 45, 14, 2.4); } }
  // Fuegos artificiales arriba de la pizzería
  if (g.party && g.party < 6 && g.endT > 0.9 + g.party * 0.55) { const s = g.party % 2 ? 1 : -1, [fx, fz] = toWorld(o, s * (1.7 + (g.party % 3) * 0.3), 1.2); play.boom(); world.burst(fx, 2.5 + (g.party % 3) * 0.4, fz, [['#ffd21f', '#fff6e4'], ['#ff6a5a', '#ffffff'], ['#7dea7f', '#fff6e4']][g.party % 3], 34, 7, 1); g.party++; }
  const a = o.yaw + 0.5 - g.endT * 0.07, d = 7.2, tx = x - Math.sin(a) * d, tz = z - Math.cos(a) * d, m = 1 - Math.exp(-dt * 4);
  camera.position.lerp(new THREE.Vector3(tx, 2.6, tz), m);
  g.fov = (g.fov || 78) + (62 - (g.fov || 78)) * m; camera.fov = g.fov; camera.updateProjectionMatrix();
  // El héroe queda en la mitad de arriba: abajo va la tarjeta
  camera.up.set(0, 1, 0); camera.lookAt(x, 0.1, z); g.juice.camera(dt, camera);
}
function drawGhost(dt) {
  const g = game;
  if (!g.ghost) return;
  let p = null;
  if (g.mode === Mode.DUEL) p = duel?.pos;
  else p = trackAt(g.ghostTrack, state === State.COUNT ? 0 : g.sim.t);
  g.ghost.root.visible = !!p && !(p.end && g.mode !== Mode.DUEL);
  if (!p) return;
  const r = g.ghost.root, k = g.mode === Mode.DUEL ? 1 - Math.exp(-dt * 11) : 1;
  if (g.mode === Mode.DUEL && r.position.distanceTo(p) > 25) r.position.copy(p);
  r.position.lerp(new THREE.Vector3(p.x, p.y, p.z), k);
  if (r.position.distanceTo(g.hero.root.position) < 2.6) r.visible = false; // encimada solo molesta
  r.rotation.order = 'YXZ'; r.rotation.y += wrap(p.yaw - r.rotation.y) * k; r.rotation.x += (-p.pitch - r.rotation.x) * k;
  g.ghost.update(dt, { pose: 'fly' });
}
// Ícono que marca la próxima parada; si queda fuera de la pantalla, se pega al borde con una flecha
const V = new THREE.Vector3();
let markKind = '';
function drawMark() {
  const { sim } = game, tg = sim.target(), kind = sim.next < 0 ? 'shop' : 'pizza', w = canvas.clientWidth, h = canvas.clientHeight;
  if (markKind !== kind) { markKind = kind; mark.innerHTML = ui.icon(kind) + '<u></u>'; }
  camera.updateMatrixWorld();
  V.set(tg[0], tg[1], tg[2]).applyMatrix4(camera.matrixWorldInverse);
  const front = V.z < -1, vx = V.x, vy = V.y;
  V.applyMatrix4(camera.projectionMatrix);
  const mx = 0.8, my = 0.6; let x = V.x, y = V.y, off = false;
  if (!front || Math.abs(x) > mx || y > 0.56 || y < -my) {
    off = true;
    if (!front) { x = vx; y = vy * 0.5; }
    const s = 1 / Math.max(Math.abs(x) / mx, Math.abs(y) / my, 1e-4);
    x *= s; y *= s;
  }
  const d = Math.hypot(tg[0] - sim.x, tg[2] - sim.z);
  mark.hidden = !off && d < 34;
  const ang = Math.atan2(-y * h, x * w);
  mark.className = off ? 'off' : '';
  mark.style.transform = `translate(${((x + 1) / 2) * w}px,${((1 - y) / 2) * h}px)`;
  mark.lastElementChild.style.transform = `rotate(${ang}rad)`;
}

// ---- Carrera con un amigo ----
function closeLink() { if (link) { link.on = {}; link.shut(); link = null; } duel = null; }
function openRoom(code, isHost) {
  closeLink();
  duel = { isHost, mine: null, his: null, pos: null, again: [false, false] };
  const me = (link = new Link(code, isHost, {
    open: () => { if (isHost) hostRound(); },
    message: onMessage,
    offline: () => ui.message('Sin conexión. Revisá internet y volvé a entrar.'),
    error: (e) => {
      if (link !== me) return;
      if (e === 'codigo-usado') return friends();
      ui.message(e === 'no-existe' ? 'No hay nadie con ese código. Pedile a tu amigo que abra Carrera.' : 'Sin conexión. Revisá internet y volvé a entrar.');
      hostAgain();
    },
    close: () => { link = null; if (game) { if (state !== State.END) hideControls(); state = State.END; game.after = null; ui.duelEnd({ gone: true, mine: duel?.mine, his: duel?.his }); } else hostAgain(); },
  }));
}
let myCode = '';
function friends() { myCode = makeCode(); ui.friends(myCode); openRoom(myCode, true); }
const hostAgain = () => setTimeout(() => { if (!game && document.querySelector('.code')) openRoom(myCode, true); }, 500);
function hostRound() {
  const n = 5 + Math.floor(Math.random() * 60);
  link.send({ t: 'load', n }); loadRound(n);
}
function loadRound(n) {
  Object.assign(duel, { mine: null, his: null, pos: null, again: [false, false], ready: [false, false] });
  startGame(n, Mode.DUEL);
  game.hold = true;
  // Los dos arman la isla y recién ahí arranca la cuenta
  setTimeout(() => { duel.pingAt = performance.now(); link?.send({ t: 'ready' }); duel.ready[0] = true; tryGo(); }, 60);
}
function tryGo() { if (duel.isHost && duel.ready[0] && duel.ready[1]) { link.send({ t: 'go' }); setTimeout(() => { if (game) game.hold = false; }, 40); } }
function onMessage(m) {
  if (m.t === 'load' && Number.isInteger(m.n) && m.n >= 0 && m.n < LEVELS) loadRound(m.n);
  else if (m.t === 'ready' && duel.ready) { duel.ready[1] = true; tryGo(); }
  else if (m.t === 'go' && game) game.hold = false;
  else if (m.t === 'pos' && Array.isArray(m.p) && m.p.every(Number.isFinite)) { const [x, y, z, yaw, pitch] = m.p; duel.pos = { x, y, z, yaw, pitch }; if (game && state !== State.END) ui.setRival(m.c | 0); }
  else if (m.t === 'end' && Number.isFinite(m.time)) { duel.his = m.time; if (duel.mine != null && !game?.after) duelResult(); }
  else if (m.t === 'again') { duel.again[1] = true; if (duel.isHost && duel.again[0]) hostRound(); }
}
function duelResult() { ui.duelEnd({ mine: duel.mine, his: duel.his, wait: duel.his == null, won: duel.mine <= duel.his }); }

// ---- Botones ----
function action(a, v, el) {
  audio.unlock();
  switch (a) {
    case 'play': return startGame(save.unlocked, Mode.LEVEL);
    case 'level': return startGame(+v, Mode.LEVEL);
    case 'next': return startGame(Math.min(LEVELS - 1, game.n + 1), Mode.LEVEL);
    case 'again': return startGame(game.n, game.mode);
    case 'playday': return startGame(dayLevel(), Mode.DAY);
    case 'ghost': return startGame(dayLevel(), Mode.DAY, { ghost: save.day.row.track });
    case 'menu': case 'home': return toMenu();
    case 'levels': return ui.levels();
    case 'day': endGame(); state = State.MENU; return ui.day();
    case 'settings': return ui.settings();
    case 'toggle': case 'invert': return ui.onSetting(a, v);
    case 'pause': if (state === State.FLY) { state = State.PAUSE; joy.release(); mark.hidden = true; ui.tip(''); audio.setWind(0); audio.muffle(true); ui.pause(game.mode === Mode.DUEL); } return;
    case 'resume': state = State.FLY; game.juice.fx = save.fx; audio.muffle(false); return ui.show('');
    case 'friends': return friends();
    case 'join': ui.message('Buscando a tu amigo…'); return openRoom(v, false);
    case 'share': {
      const text = `Te corro una carrera en Capitán Muzza. Mi código es ${myCode}.`;
      if (navigator.share) navigator.share({ text }).catch(() => {});
      else navigator.clipboard?.writeText(myCode).then(() => ui.message('Código copiado.')).catch(() => {});
      return;
    }
    case 'rematch': duel.again[0] = true; el.disabled = true; el.style.opacity = 0.5; link?.send({ t: 'again' }); if (duel.isHost && duel.again[1]) hostRound(); return;
  }
}
let auto = null;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (state === State.MENU) drawMenu(dt, now / 1000);
  else if (game) step(game.hold ? 0 : dt);
}
document.addEventListener('visibilitychange', () => {
  audio.suspend(document.hidden);
  if (document.hidden && state === State.FLY && game.mode !== Mode.DUEL) action('pause');
});
addEventListener('pointerdown', () => audio.unlock(), { capture: true });
document.addEventListener('contextmenu', (e) => e.preventDefault());

loadTextures().then(() => {
  resize();
  audio.setAudio({ sound: save.sound, music: save.music });
  joy = new Joystick($('#zone'), $('#stick'));
  buildMenu(); ui.initUI(action); ui.menu();
  // Ganchos para las pruebas automáticas (abrir con #prueba)
  if (location.hash === '#prueba') globalThis.CM = { get game() { return game; }, get state() { return state; }, get menuHero() { return menuScene.userData.hero; }, get duel() { return duel; }, camera, startGame, Mode, save, renderer, set auto(f) { auto = f; } };
  requestAnimationFrame(frame);
});
