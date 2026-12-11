// Cartoon face drawn from a number. Same seed, same face, so "New avatar" just stores a new seed.
import { rng, pick } from './util.js';

const SKIN = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac', '#d6a06b'];
const BG = ['#ffd166', '#06d6a0', '#4cc9f0', '#ef476f', '#9b5de5', '#f15bb5', '#fee440', '#80ed99'];
const HAIR = ['#161616', '#3b2416', '#5a3a22', '#0b0b0b', '#6b4226'];

export function avatar(seed) {
  const r = rng(seed), P = a => pick(a, r), n = k => Math.floor(r() * k);
  const skin = P(SKIN), bg = P(BG), hc = P(HAIR);
  const hair = n(5), eyes = n(3), mus = n(4), mouth = n(4);
  const tilt = (r() * 12 - 6).toFixed(1);
  let s = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="100" height="100" fill="${bg}"/>`;
  s += `<path d="M14 100Q18 78 50 76Q82 78 86 100Z" fill="#101913" opacity=".85"/><rect x="43" y="68" width="14" height="12" fill="${skin}"/>`;
  s += `<g transform="rotate(${tilt} 50 50)"><circle cx="26" cy="52" r="5.5" fill="${skin}"/><circle cx="74" cy="52" r="5.5" fill="${skin}"/><ellipse cx="50" cy="50" rx="24" ry="27" fill="${skin}"/>`;

  // hair: 0 bald, 1 short, 2 curly, 3 chechia (red Tunisian cap), 4 high-top
  if (hair === 0) s += `<ellipse cx="41" cy="31" rx="7" ry="3.5" fill="#fff" opacity=".35"/>`;
  if (hair === 1) s += `<path d="M26 46Q25 20 50 20Q75 20 74 46Q70 31 50 30Q30 31 26 46Z" fill="${hc}"/>`;
  if (hair === 2) for (let x = 28; x <= 72; x += 7.3) s += `<circle cx="${x}" cy="${28 + Math.abs(50 - x) / 5}" r="8" fill="${hc}"/>`;
  if (hair === 3) s += `<path d="M26 44Q25 22 50 22Q75 22 74 44Q70 33 50 32Q30 33 26 44Z" fill="${hc}"/><path d="M29 33L32 13Q50 8 68 13L71 33Q50 28 29 33Z" fill="#c8102e"/><path d="M50 10Q61 7 64 22" stroke="#111" stroke-width="2" fill="none"/><circle cx="64" cy="23" r="2.4" fill="#111"/>`;
  if (hair === 4) s += `<rect x="29" y="9" width="42" height="26" rx="7" fill="${hc}"/>`;

  const b1 = r() * 6 - 3, b2 = r() * 6 - 3;
  s += `<path d="M35 ${(41 + b1).toFixed(1)}L46 ${(40 - b1).toFixed(1)}M54 ${(40 - b2).toFixed(1)}L65 ${(41 + b2).toFixed(1)}" stroke="${hc}" stroke-width="3" stroke-linecap="round"/>`;

  // eyes: 0 dots, 1 wink, 2 googly
  if (eyes === 0) s += `<circle cx="41" cy="48" r="2.6" fill="#111"/><circle cx="59" cy="48" r="2.6" fill="#111"/>`;
  if (eyes === 1) s += `<circle cx="41" cy="48" r="2.6" fill="#111"/><path d="M55 48Q59 45 63 48" stroke="#111" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
  if (eyes === 2) {
    const o = () => (r() * 3 - 1.5);
    s += `<circle cx="41" cy="47" r="6" fill="#fff" stroke="#111"/><circle cx="59" cy="47" r="6" fill="#fff" stroke="#111"/><circle cx="${(41 + o()).toFixed(1)}" cy="${(47 + o()).toFixed(1)}" r="2.6" fill="#111"/><circle cx="${(59 + o()).toFixed(1)}" cy="${(47 + o()).toFixed(1)}" r="2.6" fill="#111"/>`;
  }
  s += `<path d="M50 50Q47 58 51 59" stroke="#000" stroke-opacity=".35" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="36" cy="58" r="4" fill="#ff5d73" opacity=".25"/><circle cx="64" cy="58" r="4" fill="#ff5d73" opacity=".25"/>`;

  // mouth: 0 grin, 1 tongue, 2 surprised, 3 smirk
  if (mouth === 0) s += `<path d="M41 66Q50 74 59 66Z" fill="#5a1010"/><path d="M43 66.5H57" stroke="#fff" stroke-width="2"/>`;
  if (mouth === 1) s += `<path d="M41 66Q50 72 59 66" stroke="#5a1010" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M50 68Q54 76 57 68Z" fill="#ff6b81"/>`;
  if (mouth === 2) s += `<ellipse cx="50" cy="68" rx="3.5" ry="4.5" fill="#5a1010"/>`;
  if (mouth === 3) s += `<path d="M42 68Q52 70 59 64" stroke="#5a1010" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;

  // moustache: 0 none, 1 thick, 2 handlebar, 3 beard
  if (mus === 1) s += `<path d="M38 63Q44 58 50 61Q56 58 62 63Q56 64 50 63Q44 64 38 63Z" fill="${hc}"/>`;
  if (mus === 2) s += `<path d="M36 60Q42 66 50 61Q58 66 64 60Q60 64 50 63.5Q40 64 36 60Z" fill="${hc}"/><path d="M36 60q-3-1-3-5M64 60q3-1 3-5" stroke="${hc}" stroke-width="2" fill="none"/>`;
  if (mus === 3) s += `<path d="M30 58Q33 78 50 78Q67 78 70 58Q66 70 50 72Q34 70 30 58Z" fill="${hc}" opacity=".75"/>`;
  return s + `</g></svg>`;
}

export const newAvatarSeed = () => Math.floor(Math.random() * 1e9);
