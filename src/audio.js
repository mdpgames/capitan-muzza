// Sonido sintetizado: no hay archivos que bajar
let ctx, master, music, sfx, wind, windGain, on = { sound: true, music: true }, timer, stepN = 0, nextAt = 0, intense = false;

export function unlock() {
  if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0.6;
  const comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
  music = ctx.createGain(); music.connect(master);
  sfx = ctx.createGain(); sfx.connect(master);
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  noise = buf;
  wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6; windFilter = f;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  wind.connect(f); f.connect(windGain); windGain.connect(sfx); wind.start();
  apply();
  nextAt = ctx.currentTime + 0.1;
  timer = setInterval(schedule, 60);
}
let noise, windFilter;
export function setAudio(cfg) { on = { ...on, ...cfg }; apply(); }
function apply() { if (!ctx) return; sfx.gain.value = on.sound ? 1 : 0; music.gain.value = on.music ? 0.32 : 0; }
export function suspend(hidden) { if (ctx) hidden ? ctx.suspend() : ctx.resume(); }
export function setWind(v, pitch = 0) {
  if (!ctx) return;
  windGain.gain.setTargetAtTime(v * 0.16, ctx.currentTime, 0.1);
  windFilter.frequency.setTargetAtTime(500 - pitch * 350, ctx.currentTime, 0.1);
}
function tone(f, at, len, type, vol, out = sfx, slide = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), at + len);
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  o.connect(g); g.connect(out); o.start(at); o.stop(at + len + 0.02);
}
function hiss(at, len, vol, freq, out = sfx) {
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0008, at + len);
  s.connect(f); f.connect(g); g.connect(out); s.start(at, Math.random()); s.stop(at + len);
}
const N = (n) => 440 * 2 ** ((n - 69) / 12);
export const play = {
  tap: () => tone(620, ctx.currentTime, 0.07, 'square', 0.08),
  count: () => tone(N(69), ctx.currentTime, 0.18, 'square', 0.16),
  go: () => { tone(N(81), ctx.currentTime, 0.45, 'square', 0.18); hiss(ctx.currentTime, 0.7, 0.3, 1400); },
  // Cada pizza suena un poco más aguda que la anterior
  pizza: (n) => { const s = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24][Math.min(14, n)], t = ctx.currentTime; tone(N(72 + s), t, 0.12, 'square', 0.16); tone(N(76 + s), t + 0.07, 0.12, 'square', 0.16); tone(N(79 + s), t + 0.14, 0.28, 'square', 0.16); },
  all: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(N(72 + s), ctx.currentTime + 0.25 + i * 0.07, 0.25, 'triangle', 0.3)),
  crash: () => { const t = ctx.currentTime; hiss(t, 0.45, 0.8, 900); tone(170, t, 0.4, 'sawtooth', 0.3, sfx, 0.3); },
  win: () => [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => { tone(N(67 + s), ctx.currentTime + i * 0.11, 0.3, 'square', 0.16); tone(N(55 + s), ctx.currentTime + i * 0.11, 0.3, 'triangle', 0.22); }),
  lose: () => [7, 5, 3, 0].forEach((s, i) => tone(N(57 + s), ctx.currentTime + i * 0.2, 0.35, 'triangle', 0.35)),
  tick: () => tone(1050, ctx.currentTime, 0.06, 'square', 0.12),
  starOff: () => { tone(N(64), ctx.currentTime, 0.14, 'triangle', 0.35); tone(N(59), ctx.currentTime + 0.12, 0.25, 'triangle', 0.35); },
  star: (i) => tone(N(76 + i * 4), ctx.currentTime, 0.35, 'square', 0.16),
  thunder: () => hiss(ctx.currentTime, 0.9, 0.35, 500),
};
for (const k in play) { const f = play[k]; play[k] = (...a) => { if (ctx && ctx.state === 'running') f(...a); }; }
export const setIntense = (v) => { intense = v; };

// Tarantela propia en 6/8, menor con vuelta a mayor
const MEL = [
  [69, 0, 72, 76, 0, 72], [69, 0, 72, 76, 0, 76], [77, 0, 76, 74, 0, 71], [68, 0, 71, 74, 0, 0],
  [74, 0, 74, 74, 0, 76], [77, 0, 74, 71, 0, 68], [76, 0, 74, 72, 0, 71], [69, 0, 76, 69, 0, 0],
  [79, 0, 76, 72, 0, 76], [79, 0, 81, 79, 0, 76], [77, 0, 74, 71, 0, 74], [77, 0, 79, 77, 0, 74],
  [76, 0, 72, 69, 0, 72], [74, 0, 71, 68, 0, 71], [72, 71, 69, 68, 69, 71], [69, 0, 64, 69, 0, 0],
];
const BASS = [45, 45, 40, 40, 38, 40, 45, 45, 48, 48, 43, 43, 45, 40, 40, 45];
function schedule() {
  if (!ctx || ctx.state !== 'running') return;
  if (nextAt < ctx.currentTime - 0.5) nextAt = ctx.currentTime + 0.05;
  while (nextAt < ctx.currentTime + 0.25) {
    const bar = Math.floor(stepN / 6) % 16, k = stepN % 6, len = intense ? 0.128 : 0.15;
    const n = MEL[bar][k];
    if (n) { tone(N(n), nextAt, len * 1.6, 'square', 0.16, music); if (intense) tone(N(n + 12), nextAt, len, 'triangle', 0.1, music); }
    if (k === 0) tone(N(BASS[bar]), nextAt, len * 2.4, 'triangle', 0.5, music);
    if (k === 2 || k === 5) tone(N(BASS[bar] + 12 + (k === 5 ? 7 : 0)), nextAt, len, 'triangle', 0.24, music);
    if (k === 0 || k === 3) hiss(nextAt, 0.05, 0.22, 6000, music);
    stepN++; nextAt += len;
  }
}
