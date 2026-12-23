// Todo se guarda en el teléfono hasta que haya servidor
const KEY = 'capitan-muzza-1';
const base = { unlocked: 0, stars: {}, best: {}, tracks: {}, day: {}, invert: false, sens: 0.5, fx: !globalThis.matchMedia?.('(prefers-reduced-motion:reduce)').matches, sound: true, music: true, joyX: 0.5, seen: false, surfed: false };
let data = { ...base };
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* datos rotos: arranca de cero */ }
if (!data.v) { // los niveles 1 a 10 se rediseñaron: sus récords viejos ya no se pueden comparar
  for (let n = 0; n < 10; n++) { delete data.best[n]; delete data.tracks[n]; }
  data.v = 2;
}
if (data.v < 3) { // con las rampas cambió el recorrido de estos niveles
  for (const n of [22, 24, 37, 71, 79, 97, 99, 100]) { delete data.best[n - 1]; delete data.tracks[n - 1]; }
  data.v = 3;
}
export const save = data;
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { // sin lugar: se sacrifican las sombras viejas, nunca el progreso
    data.tracks = {};
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* modo privado */ }
  }
}
// fast: el recorrido es el más rápido hasta ahora y pasa a ser la sombra del nivel
export function addResult(n, r, track, day, fast) {
  const isBest = !(save.best[n]?.points >= r.points);
  save.stars[n] = Math.max(save.stars[n] || 0, r.stars);
  if (isBest) { save.best[n] = { points: r.points, time: r.time }; }
  if (fast) save.tracks[n] = track;
  if (!day) save.unlocked = Math.max(save.unlocked, Math.min(99, n + 1));
  else {
    // Una fila por jugador, como va a ser con servidor. El recorrido viaja con el puntaje.
    if (!(save.day.key === day && save.day.row?.points >= r.points)) save.day = { key: day, row: { points: r.points, time: r.time, stars: r.stars, track } };
  }
  persist();
  return isBest;
}
