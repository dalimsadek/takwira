// Paints a FIFA-style player card on a canvas, used as the texture of the 3D cards on the board.
import { mainSrc, cartoonDataUrl } from './photos.js';
import { nickOf } from './lang.js';

const W = 256, H = 360;
const TIERS = {
  gold: ['#fbe9a0', '#e0b02a', '#9c6f08', '#2b1d00'],
  silver: ['#f4f6f9', '#bfc8d2', '#7f8b99', '#172029'],
  bronze: ['#f4cba5', '#c78550', '#7f4c25', '#2a1407'],
};
const SIDE = { a: '#e8283f', b: '#2f63ff' };
const imgCache = new Map();

function loadImg(src) {
  if (!imgCache.has(src)) {
    imgCache.set(src, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));
  }
  return imgCache.get(src);
}

function shape(g) {
  g.beginPath();
  g.moveTo(26, 0); g.lineTo(W - 26, 0); g.lineTo(W, 22); g.lineTo(W, H - 40);
  g.lineTo(W / 2, H); g.lineTo(0, H - 40); g.lineTo(0, 22); g.closePath();
}

/** Draw the card. Returns { canvas, ready } where ready resolves once the picture is painted. */
export function cardCanvas(p, { ovr, role, tier, side }) {
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const [hi, mid, lo, ink] = TIERS[tier] || TIERS.bronze;

  const paint = img => {
    g.clearRect(0, 0, W, H);
    g.save(); shape(g); g.clip();
    const grd = g.createLinearGradient(0, 0, W, H);
    grd.addColorStop(0, hi); grd.addColorStop(0.55, mid); grd.addColorStop(1, lo);
    g.fillStyle = grd; g.fillRect(0, 0, W, H);
    // foil streaks
    g.globalAlpha = 0.18; g.fillStyle = '#fff';
    for (let i = -2; i < 6; i++) { g.beginPath(); g.moveTo(i * 60, 0); g.lineTo(i * 60 + 24, 0); g.lineTo(i * 60 - 76, H); g.lineTo(i * 60 - 100, H); g.fill(); }
    g.globalAlpha = 1;
    // picture
    if (img) {
      const box = 176, x = (W - box) / 2 + 18, y = 26;
      const k = Math.max(box / img.naturalWidth, box / img.naturalHeight);
      const w = img.naturalWidth * k, h = img.naturalHeight * k;
      g.save(); g.beginPath(); g.rect(x, y, box, box); g.clip();
      g.drawImage(img, x + (box - w) / 2, y + (box - h) / 2, w, h); g.restore();
    }
    g.restore();
    // side colour frame
    g.lineWidth = 8; g.strokeStyle = SIDE[side] || '#fff'; shape(g); g.stroke();
    // text
    g.fillStyle = ink; g.textAlign = 'center'; g.direction = 'ltr';
    g.font = '800 64px "Saira Condensed", "Arial Narrow", sans-serif'; g.fillText(String(ovr), 48, 82);
    g.font = '700 28px "Saira Condensed", "Arial Narrow", sans-serif'; g.fillText(role, 48, 114);
    let name = String(p.name).toUpperCase();
    const arName = /[؀-ۿ]/.test(name);
    g.direction = arName ? 'rtl' : 'ltr';
    g.font = arName ? '800 34px "Cairo", Arial, sans-serif' : '800 38px "Saira Condensed", "Arial Narrow", sans-serif';
    while (g.measureText(name).width > W - 36 && name.length > 3) name = name.slice(0, -2) + '…';
    g.fillText(name, W / 2, 252);
    g.globalAlpha = 0.35; g.fillRect(40, 266, W - 80, 2); g.globalAlpha = 1;
    let nick = String(nickOf(p));
    if (!nick) return;
    const arabic = /[؀-ۿ]/.test(nick);
    g.direction = arabic ? 'rtl' : 'ltr';
    g.font = arabic ? '700 22px "Cairo", Arial, sans-serif' : 'italic 600 20px "Barlow", Arial, sans-serif';
    while (g.measureText(nick).width > W - 44 && nick.length > 3) nick = nick.slice(0, -2) + '…';
    g.fillText(nick, W / 2, 294);
  };

  paint(null);
  // the 3D board only draws pictures it may read back: not https links
  const src = mainSrc(p);
  const usable = src && !src.startsWith('https://') ? src : cartoonDataUrl(p);
  const ready = (document.fonts ? document.fonts.ready : Promise.resolve())
    .then(() => loadImg(usable))
    .then(img => img || loadImg(cartoonDataUrl(p)))
    .then(img => { paint(img); });
  return { canvas: c, ready };
}
