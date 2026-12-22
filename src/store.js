// Todo se guarda en el teléfono hasta que haya servidor
const KEY = 'capitan-muzza-1';
const base = { unlocked: 0, stars: {}, best: {}, tracks: {}, day: {}, invert: false, sens: 0.5, sound: true, music: true, joyX: 0.5, seen: false };
let data = { ...base };
try { data = { ...base, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* datos rotos: arranca de cero */ }
export const save = data;
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch { // sin lugar: se sacrifican las sombras viejas, nunca el progreso
    data.tracks = {};
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* modo privado */ }
  }
}
export function addResult(n, r, track, day) {
  const isBest = !(save.best[n]?.points >= r.points);
  save.stars[n] = Math.max(save.stars[n] || 0, r.stars);
  if (isBest) { save.best[n] = { points: r.points, time: r.time }; save.tracks[n] = track; }
  if (!day) save.unlocked = Math.max(save.unlocked, Math.min(99, n + 1));
  else {
    // Una fila por jugador, como va a ser con servidor. El recorrido viaja con el puntaje.
    if (!(save.day.key === day && save.day.row?.points >= r.points)) save.day = { key: day, row: { points: r.points, time: r.time, stars: r.stars, track } };
  }
  persist();
  return isBest;
}
