// Bits used by both the host screen and the player screen.
export const SHAPES = ['▲', '◆', '●', '■'];
export const COLORS = ['#e0313b', '#2b6fd6', '#1f8a4c', '#c98a00', '#8e44ad', '#e8762b', '#0e9aa7', '#d6336c'];
// Picture zoom: starts close up and steps out as time runs down. frac = time left / total.
const START = [3, 5, 8];
export function zoomScale(level, frac) {
  const s = START[level] ?? 5;
  const step = Math.min(3, Math.floor((1 - Math.max(0, Math.min(1, frac))) * 4)); // 0..3
  const steps = [s, s * 0.6, s * 0.38, Math.max(1.15, s * 0.22)];
  return Math.max(1, +steps[step].toFixed(2));
}
