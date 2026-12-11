// Small helpers shared by every module. No app state lives here.

export const $ = (sel, root = document) => root.querySelector(sel);

/** Escape text before it goes into an HTML string. Use it on every name, nickname or stored value. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** A rating: whole number from 1 to 99, 50 when missing. */
export const rating = v => clamp(Math.round(Number(v) || 50), 1, 99);

export const pick = (arr, rnd = Math.random) => arr[Math.floor(rnd() * arr.length)];

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** Stable number from a string (FNV-1a). */
export function hash(s) {
  let h = 2166136261;
  for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Seeded random generator (mulberry32): same seed, same sequence. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

export const avg = (sum, count) => count ? Math.round(sum / count) : 0;
export const sum = (list, f) => list.reduce((s, x) => s + f(x), 0);

let toastTimer;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
}
