// Pantallas y marcador en HTML. Regla: un solo botón de color fuerte por pantalla; el resto, íconos apagados.
import LOGO from '../arte/logo.png';
import { save, persist } from './store.js';
import { LEVELS, dayKey } from './levels.js';
import { play, setAudio } from './audio.js';
import { cleanCode } from './net.js';
import { STAR_HEAT } from './sim.js';

const STAR_AT = [0.03, ...STAR_HEAT];

const I = {
  play: '<path d="M7 4v16l13-8z" fill="currentColor" stroke="none"/>',
  gear: '<path d="M12 8.2a3.8 3.8 0 100 7.6 3.8 3.8 0 000-7.6zM10 2h4l.6 3 2.1 1.2 2.9-1 2 3.4-2.300 2v2.800l2.300 2-2 3.400-2.900-1-2.100 1.200L14 22h-4l-.6-3-2.100-1.200-2.900 1-2-3.400 2.300-2v-2.800l-2.300-2 2-3.400 2.900 1L9.400 5z"/>',
  day: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2.500v4M16 2.500v4"/>',
  friends: '<circle cx="8" cy="8" r="3.500"/><circle cx="17" cy="9" r="2.800"/><path d="M1.500 20c0-4 3-6.500 6.500-6.500s6.500 2.500 6.500 6.500M16 14c3.500 0 6 2 6.500 6"/>',
  map: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  back: '<path d="M15 4l-8 8 8 8"/>', pause: '<path d="M8 4v16M16 4v16"/>', again: '<path d="M20 12a8 8 0 11-2.500-5.800M20 3v5h-5"/>',
  home: '<path d="M3 11l9-8 9 8M6 9.500V21h12V9.500"/>', share: '<path d="M12 15V3M7.500 7L12 2.500 16.500 7M5 12v9h14v-9"/>',
  sound: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 8.500a5 5 0 010 7M19 6a8.500 8.500 0 010 12"/>', music: '<path d="M9 18V5l11-2v13"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="16" r="2.500"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', ghost: '<path d="M5 21V11a7 7 0 0114 0v10l-3-2-2 2-2-2-2 2-2-2z"/><path d="M9.500 10.500v1.500M14.500 10.500v1.500"/>',
  fx: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.300 3.300M15.700 15.700L19 19M19 5l-3.300 3.300M8.300 15.700L5 19"/>',
  star: '<path d="M12 2.500l3 6.300 6.900.9-5 4.800 1.200 6.900L12 18l-6.100 3.400 1.200-6.900-5-4.800 6.900-.9z" fill="currentColor" stroke-linejoin="round"/>',
  heart: '<path d="M12 21C5 15.500 2.500 12 2.500 8.500a5 5 0 019.500-2 5 5 0 019.500 2C21.500 12 19 15.500 12 21z" fill="currentColor"/>',
  clock: '<circle cx="12" cy="13.500" r="8.500"/><path d="M12 8.500v5l3 2M9.500 2h5M12 2v3"/>', snow: '<path d="M12 2v20M3.500 7l17 10M20.500 7l-17 10M9 3.500l3 3 3-3M9 20.500l3-3 3 3"/>',
  pizza: '<path d="M2.500 6C8 2.500 16 2.500 21.500 6L12 22z" fill="#ffd21f" stroke="#c9762c" stroke-width="2"/><circle cx="9.500" cy="9" r="1.800" fill="#d3261f" stroke="none"/><circle cx="14.500" cy="9.500" r="1.800" fill="#d3261f" stroke="none"/><circle cx="12" cy="14" r="1.700" fill="#d3261f" stroke="none"/>',
  shop: '<path d="M3 9l2-6h14l2 6zM5 9v12h14V9" fill="#fff6e4" stroke="#d3261f"/><path d="M10 21v-7h4v7z" fill="#d3261f" stroke="none"/>',
};
export const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${I[n]}</svg>`;
const btn = (act, ic, label, cls = '') => `<button class="b ${cls}" data-a="${act}" aria-label="${label}">${icon(ic)}</button>`;
const stars = (n, cls = '') => `<span class="stars ${cls}">${[0, 1, 2].map((k) => icon('star', k < n ? 'on' : '')).join('')}</span>`;
export const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')},${Math.floor((t * 10) % 10)}`;

const $ = (s) => document.querySelector(s);
let act = () => {};
export function initUI(handler) {
  act = handler; setFx();
  $('#ui').addEventListener('click', (e) => {
    const b = e.target.closest('[data-a]');
    if (!b || b.disabled) return;
    play.tap();
    act(b.dataset.a, b.dataset.v, b);
  });
  $('#ui').addEventListener('input', (e) => { if (e.target.type === 'range') { save.sens = +e.target.value; persist(); } });
}
export function show(html, cls = '') { const u = $('#ui'); u.className = cls; u.innerHTML = html; if (html && cls !== 'menu') play.slide(); }
export const setFx = () => $('#game').classList.toggle('calm', !save.fx);

export function menu() {
  const day = new Date().getDate();
  show(`<header class="right">${btn('settings', 'gear', 'Opciones')}</header>
    <img class="logo" src="${LOGO}" alt="Capitán Muzza">
    <footer><button class="b main" data-a="play">${icon('play')}<span>Nivel ${save.unlocked + 1}</span></button>
    <nav>${btn('levels', 'map', 'Niveles')}<button class="b" data-a="day" aria-label="Nivel del día">${icon('day')}<b class="date">${day}</b></button>${btn('friends', 'friends', 'Carrera')}</nav></footer>`, 'menu');
}
const head = (title) => `<header>${btn('menu', 'back', 'Volver')}<h1>${title}</h1></header>`;
export function levels() {
  let html = ''; const from = Math.max(0, save.unlocked - 12);
  for (let n = 0; n < LEVELS; n++) {
    const open = n <= save.unlocked;
    html += `<button class="lv ${n === save.unlocked ? 'now' : ''}" style="--i:${Math.max(0, Math.min(24, n - from))}" data-a="level" data-v="${n}" ${open ? '' : 'disabled'} aria-label="Nivel ${n + 1}">${open ? `<b>${n + 1}</b>${stars(save.stars[n] || 0)}` : icon('lock')}</button>`;
  }
  show(`${head('Niveles')}<div class="scroll grid">${html}</div>`, 'panel');
  $('.lv.now')?.scrollIntoView({ block: 'center' });
}
export function day() {
  const row = save.day.key === dayKey() ? save.day.row : null;
  show(`${head('Nivel del día')}<div class="scroll rank">${row
    ? `<button class="row" data-a="ghost" aria-label="Competir contra tu sombra"><i>1</i><span>Vos</span><b>${row.points}</b>${icon('ghost')}</button>`
    : `<p class="empty">Todavía no jugó nadie. Estrenalo vos.</p>`}</div>
    <footer><button class="b main" data-a="playday" aria-label="Jugar">${icon('play')}</button></footer>`, 'panel');
}
// Extremos del slider: el mismo movimiento de palanca, con curva abierta o cerrada
const turn = (sharp) => `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${sharp ? '<path d="M6 21v-9a4 4 0 014-4h10M15 3l5 5-5 5"/>' : '<path d="M8 21C8 14 10 9 15 4M9 4.5L15 4l.8 6"/>'}</svg>`;
export function settingsRows() {
  const sw = (k, ic, label) => `<button class="sw" role="switch" aria-checked="${save[k]}" data-a="toggle" data-v="${k}" aria-label="${label}">${icon(ic)}<u></u></button>`;
  // Dos dibujos: palanca hacia arriba y qué hace el héroe
  const pic = (up) => `<svg viewBox="0 0 88 60" aria-hidden="true"><circle cx="24" cy="32" r="19" fill="none" stroke="currentColor" stroke-width="3" opacity=".5"/><circle cx="24" cy="21" r="9" fill="currentColor"/><g transform="translate(66 30) rotate(${up ? -32 : 32})"><path d="M-17 -5L4 -5 4 5-17 9z" fill="#d3261f"/><rect x="-6" y="-4" width="17" height="9" rx="3" fill="#2f9a3c"/><circle cx="14" cy="-2" r="5" fill="#f0ae7c"/><rect x="10" y="3" width="13" height="4" rx="2" fill="#ffc21a"/></g></svg>`;
  return `<div class="set">${sw('sound', 'sound', 'Sonido')}${sw('music', 'music', 'Música')}${sw('fx', 'fx', 'Efectos')}
    <label class="sens">${turn(false)}<input type="range" min="0" max="1" step="0.05" value="${save.sens}" aria-label="Sensibilidad">${turn(true)}</label>
    <div class="inv" role="radiogroup" aria-label="Joystick vertical">${[false, true].map((v) => `<button role="radio" aria-checked="${save.invert === v}" data-a="invert" data-v="${v}" aria-label="${v ? 'Joystick arriba, baja' : 'Joystick arriba, sube'}">${pic(!v)}</button>`).join('')}</div></div>`;
}
export function settings() { show(`${head('Opciones')}<div class="center">${settingsRows()}</div>`, 'panel'); }
export function pause(duel) {
  show(`<div class="card">${settingsRows()}<div class="acts">${btn('home', 'home', 'Salir')}${duel ? '' : btn('again', 'again', 'Empezar de nuevo')}<button class="b main" data-a="resume" aria-label="Seguir">${icon('play')}</button></div></div>`, 'dim');
}
export function onSetting(a, v) {
  if (a === 'toggle') { save[v] = !save[v]; setFx(); setAudio({ sound: save.sound, music: save.music }); }
  else save.invert = v === 'true';
  persist();
  const s = $('.set'); if (s) s.outerHTML = settingsRows();
}
export function win({ r, n, best, day: isDay, rival, gap }) {
  const verdict = rival == null ? '' : `<h2>${rival ? '¡Le ganaste a tu sombra!' : 'Tu sombra llegó antes'}</h2>`;
  show(`<div class="card low">${verdict || '<h2>¡Pizzas entregadas!</h2>'}${stars(0, 'big')}<p class="pts"><b>0</b> puntos${best ? '<em class="rec">Tu récord</em>' : ''}</p>
    <p class="took">${icon('clock')}${time(r.time)}${gap == null ? '' : `<em class="${gap > 0 ? 'slow' : ''}">${gapText(gap)}</em>`}</p>
    <div class="acts">${btn(isDay ? 'day' : 'home', isDay ? 'back' : 'home', isDay ? 'Volver al ranking' : 'Salir')}${isDay || n >= LEVELS - 1 ? '' : btn('again', 'again', 'Jugar de nuevo')}<button class="b main" data-a="${isDay || n >= LEVELS - 1 ? 'again' : 'next'}" aria-label="${isDay ? 'Jugar de nuevo' : 'Siguiente nivel'}">${icon(isDay || n >= LEVELS - 1 ? 'again' : 'play')}</button></div></div>`, 'over');
  const list = document.querySelectorAll('.stars.big .i');
  for (let i = 0; i < r.stars; i++) setTimeout(() => { if (!list[i]?.isConnected) return; list[i].classList.add('on', 'slam'); play.star(i); navigator.vibrate?.(15); if (i === 2) confetti(); }, 350 + i * 300);
  const el = $('.pts b'), t0 = performance.now(); let beat = 0;
  const roll = () => { if (!el.isConnected) return; const k = Math.min(1, (performance.now() - t0) / 1000); el.textContent = Math.round(r.points * k); if (Math.floor(k * 14) > beat) { beat = Math.floor(k * 14); play.roll1(k); } if (k < 1) requestAnimationFrame(roll); else { el.classList.add('pop'); const s = $('.rec'); if (s) { s.classList.add('go'); play.stamp(); } } };
  roll();
}
export function lose(got, total) {
  show(`<div class="card low"><h2>Perdiste</h2><p class="pts">${icon('pizza')} <b>${got}/${total}</b></p><div class="acts">${btn('home', 'home', 'Salir')}<button class="b main" data-a="again" aria-label="Jugar de nuevo">${icon('again')}</button></div></div>`, 'over');
}
export function friends(code) {
  show(`${head('Carrera')}<div class="center duel"><p>Pasale este código a tu amigo</p><button class="code" data-a="share" aria-label="Compartir el código ${code}"><b>${code}</b>${icon('share')}</button>
    <hr><p>O escribí el código de tu amigo</p><input id="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="go" aria-label="Código de tu amigo"><p class="msg" role="status"></p></div>`, 'panel');
  const inp = $('#code');
  inp.addEventListener('input', () => { inp.value = cleanCode(inp.value); message(''); if (inp.value.length === 4) { inp.blur(); act('join', inp.value); } });
}
export const message = (t) => { const m = $('.msg'); if (m) m.textContent = t; };
export function duelEnd({ won, mine, his, wait, gone }) {
  const title = gone ? 'Tu amigo se desconectó' : wait ? 'Falta que llegue tu amigo' : won ? '¡Ganaste!' : 'Perdiste';
  show(`<div class="card low"><h2>${title}</h2>${mine != null ? `<table><tr><td>Vos</td><td>${time(mine)}</td></tr>${his != null ? `<tr><td>Tu amigo</td><td>${time(his)}</td></tr>` : ''}</table>` : his != null ? `<p>Tu amigo entregó en ${time(his)}</p>` : ''}
    <div class="acts">${btn('home', 'home', 'Salir')}${wait || gone ? '' : `<button class="b main" data-a="rematch" aria-label="Revancha">${icon('again')}</button>`}</div></div>`, 'over');
}

// ---- Marcador ----
let H = {};
export function hud(total, { duel = false, lives = 3 } = {}) {
  $('#hud').innerHTML = `<button class="b flat" id="pause" aria-label="Pausa">${icon('pause')}</button>
    <div class="mid">${duel ? '' : `<div class="clock">${icon('clock')}<b></b></div><div class="heat"><i></i>${STAR_AT.map((v) => icon('star', 'on').replace('<svg', `<svg style="left:${v * 100}%"`)).join('')}</div>`}<div class="piz">${icon('pizza')}<b>0/${total}</b></div>${duel ? `<div class="rival">${icon('ghost')}<b>0/${total}</b></div>` : `<div class="gap"></div>`}</div>
    <div class="lives">${duel ? '' : icon('heart').repeat(lives)}</div>`;
  H = { piz: $('.piz'), n: $('.piz b'), heat: $('.heat i'), clock: $('.clock b'), mid: $('.mid'), marks: [...document.querySelectorAll('.heat .i')], sec: -1, lives: [...document.querySelectorAll('.lives .i')], rival: $('.rival b'), total };
  $('#pause').onclick = () => { play.tap(); act('pause'); };
  $('#hud').hidden = false;
}
export const hideHud = () => { $('#hud').hidden = true; setSpeed(0, 0); tip(''); };
// Velocidad: aparece solo cuando llevás impulso, y se pone dorada cerca del tope
let shownSpeed = 0;
export function setSpeed(v, fast) {
  const e = $('#speed'), n = fast > 0.08 ? Math.round(v * 3.6) : 0;
  if (n === shownSpeed) return;
  shownSpeed = n; e.hidden = !n; if (!n) return;
  e.textContent = `${n} km/h`; e.classList.toggle('top', fast > 0.8); e.style.fontSize = `${Math.round(22 + fast * 14)}px`;
}
export function tip(text) { const e = $('#tip'); if (e.textContent !== text) e.textContent = text; e.hidden = !text; }
export function setPizzas(n) { H.n.textContent = `${n}/${H.total}`; H.piz.classList.remove('pop'); void H.piz.offsetWidth; H.piz.classList.add('pop'); }
export const setRival = (n) => { if (H.rival) H.rival.textContent = `${n}/${H.total}`; };
// Cuenta regresiva: segundos en grande y una estrella que se apaga cada vez que se pasa su marca
export function setTime(v, left) {
  if (!H.heat) return;
  H.heat.style.width = `${(v * 100).toFixed(1)}%`;
  const sec = Math.max(0, Math.ceil(left));
  if (sec === H.sec) return;
  if (sec <= 10 && sec > 0 && H.sec > sec) play.tick();
  H.sec = sec; H.clock.textContent = sec;
  H.mid.classList.toggle('late', sec <= 10 && sec > 0);
  if (!sec && !H.mid.classList.contains('cold')) { H.mid.classList.add('cold'); $('.clock .i').outerHTML = icon('snow'); }
  H.marks.forEach((m, i) => { if (m.classList.contains('on') && v < STAR_AT[i] && i > 0) { m.classList.remove('on'); m.classList.add('off'); drop(m); play.starOff(); } });
}
// Diferencia con tu sombra al agarrar cada pizza
const gapText = (s) => `${s > 0 ? '+' : '−'}${Math.abs(s).toFixed(1).replace('.', ',')}`;
export function setGap(s) {
  const g = $('.gap'); if (!g) return;
  g.textContent = gapText(s); g.className = 'gap' + (s > 0 ? ' slow' : ''); void g.offsetWidth; g.classList.add('go');
}
export function setLives(n) { H.lives.forEach((e, i) => { if (i >= n && !e.classList.contains('gone')) { drop(e); e.classList.add('gone'); } }); }
// ---- Juice de la interfaz ----
const box = (e) => { const g = $('#game').getBoundingClientRect(), r = e.getBoundingClientRect(); return [r.x - g.x + r.width / 2, r.y - g.y + r.height / 2]; };
function sprite(name, x, y, css, frames, opt) {
  const e = document.createElement('div'); e.innerHTML = icon(name); e.className = 'sp'; e.style.cssText = `left:${x}px;top:${y}px;${css}`;
  $('#fly').append(e); e.animate(frames, { fill: 'forwards', ...opt }).onfinish = () => e.remove();
}
// Copia que se cae cuando perdés una vida o una estrella
function drop(el) {
  if (!save.fx) return;
  const [x, y] = box(el), heart = !!el.closest('.lives');
  sprite(heart ? 'heart' : 'star', x, y, `color:${heart ? '#ff4a42' : '#ffd21f'}`, [{ transform: 'scale(1.6)' }, { transform: 'translate(8px,-26px) scale(1.3) rotate(20deg)', offset: 0.25 }, { transform: 'translate(26px,150px) scale(.7) rotate(160deg)', opacity: 0 }], { duration: 750, easing: 'ease-in' });
}
// La pizza vuela del anillo al contador
export function flyPizza(x, y) {
  if (!save.fx || !H.piz) return;
  const [tx, ty] = box(H.piz.firstElementChild), dx = tx - x, dy = ty - y;
  sprite('pizza', x, y, '', [{ transform: 'scale(2.2) rotate(-30deg)' }, { transform: `translate(${dx * 0.35 + 46}px,${dy * 0.45}px) scale(1.9) rotate(140deg)`, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(1) rotate(360deg)` }], { duration: 430, easing: 'cubic-bezier(.4,0,.8,.6)' });
}
export function pow(x, y) { // estallido de historieta en el choque
  if (!save.fx) return;
  const e = document.createElement('div'), P = (r, n) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / n) * Math.PI, q = i % 2 ? r * 0.58 : r * (i % 4 ? 1 : 0.84); return `${50 + Math.sin(a) * q},${50 - Math.cos(a) * q}`; }).join(' ');
  e.className = 'pow'; e.style.cssText = `left:${x}px;top:${y}px`; e.innerHTML = `<svg viewBox="0 0 100 100"><polygon points="${P(49, 11)}" fill="#d3261f"/><polygon points="${P(38, 11)}" fill="#ffd21f"/><polygon points="${P(22, 11)}" fill="#fff6e4"/></svg>`;
  $('#fly').append(e); e.animate([{ transform: 'scale(.2) rotate(-25deg)' }, { transform: 'scale(1.15) rotate(6deg)', offset: 0.3 }, { transform: 'scale(1) rotate(0)', opacity: 1, offset: 0.65 }, { transform: 'scale(1.3)', opacity: 0 }], { duration: 480 }).onfinish = () => e.remove();
}
export function confetti() {
  if (!save.fx) return;
  const w = $('#game').clientWidth, h = $('#game').clientHeight, col = ['#ffd21f', '#d3261f', '#2f9a3c', '#fff6e4'];
  for (let i = 0; i < 46; i++) {
    const e = document.createElement('div'), x = Math.random() * w, s = 7 + Math.random() * 8, d = (Math.random() - 0.5) * 120;
    e.className = 'cf'; e.style.cssText = `left:${x}px;width:${s}px;height:${s * 0.6}px;background:${col[i % 4]}`;
    $('#fly').append(e); e.animate([{ transform: 'translateY(-20px)' }, { transform: `translate(${d}px,${h + 30}px) rotate(${600 + Math.random() * 600}deg) rotateX(900deg)` }], { duration: 1700 + Math.random() * 1600, delay: Math.random() * 700, easing: 'cubic-bezier(.2,.4,.7,1)', fill: 'both' }).onfinish = () => e.remove();
  }
}
// Entra a la partida abriendo un círculo, como en los dibujitos
export function iris() { if (save.fx) $('#game').animate([{ clipPath: 'circle(0% at 50% 52%)' }, { clipPath: 'circle(18% at 50% 52%)', offset: 0.35 }, { clipPath: 'circle(80% at 50% 52%)' }], { duration: 520, easing: 'ease-in' }); }
export const allPizzas = () => H.piz?.classList.add('all');
export const clearFly = () => { $('#fly').innerHTML = ''; };
export function count(n) { const c = $('#count'); c.innerHTML = n ? `<b>${n}</b>` : ''; }
export function flash() { const f = $('#flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); }
