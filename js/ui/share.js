// A picture of a finished match (man of the match, best keeper and defender, ranking) to send in the WhatsApp group.
// Uses the phone's share sheet when it can share files, otherwise downloads the PNG.
import { mainSrc, cartoonDataUrl } from '../core/photos.js';
import { fmt } from '../core/level.js';
import { T } from './text.js';

const W = 1080, H = 1350;
const load = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
async function photo(p) {
  const src = mainSrc(p);
  // pictures from other sites would block the export, so those players get their cartoon
  return (src && !src.startsWith('https://') && await load(src)) || await load(cartoonDataUrl(p));
}
function circle(g, img, cx, cy, r, ring) {
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.closePath(); g.clip();
  g.fillStyle = '#1a2a22'; g.fillRect(cx - r, cy - r, r * 2, r * 2);
  if (img) { const k = Math.max(2 * r / img.naturalWidth, 2 * r / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k; g.drawImage(img, cx - w / 2, cy - h / 2, w, h); }
  g.restore();
  g.lineWidth = 8; g.strokeStyle = ring; g.beginPath(); g.arc(cx, cy, r + 4, 0, Math.PI * 2); g.stroke();
}
const fit = (g, text, max) => { let t = String(text); while (g.measureText(t).width > max && t.length > 3) t = t.slice(0, -2) + '…'; return t; };

export async function shareMatch({ match, res, P, teamNames }) {
  if (document.fonts) await document.fonts.ready;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const D = '"Saira Condensed","Arial Narrow",Arial,sans-serif', BODY = '"Barlow",Arial,sans-serif';

  // night pitch background
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1a12'); bg.addColorStop(1, '#040807');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(0,0,0,0)'; g.fillRect(0, i * 150, W, 150); }
  const glow = g.createRadialGradient(W / 2, 420, 40, W / 2, 420, 520); glow.addColorStop(0, 'rgba(242,193,78,.35)'); glow.addColorStop(1, 'rgba(242,193,78,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);

  g.textAlign = 'center'; g.fillStyle = '#f2c14e'; g.font = `800 44px ${D}`;
  g.fillText('KORA TEAM DRAW', W / 2, 78);
  g.fillStyle = '#fff'; g.font = `800 64px ${D}`;
  g.fillText(`${T.mName(match.n).toUpperCase()}`, W / 2, 148);
  g.fillStyle = '#94a59b'; g.font = `600 30px ${BODY}`;
  g.fillText(fit(g, `${teamNames.a}  vs  ${teamNames.b}`, W - 120), W / 2, 194);

  // man of the match
  const m = P(res.motm.id);
  circle(g, await photo(m), W / 2, 400, 150, '#f2c14e');
  g.fillStyle = '#f2c14e'; g.font = `800 40px ${D}`; g.fillText(`🏆 ${T.mMotm.toUpperCase()}`, W / 2, 610);
  g.fillStyle = '#fff'; g.font = `800 76px ${D}`; g.fillText(fit(g, m.name.toUpperCase(), W - 140), W / 2, 688);
  g.fillStyle = '#f2c14e'; g.font = `800 56px ${D}`; g.fillText(`${fmt(res.motm.avg)} / 10`, W / 2, 750);

  // best keeper, best defender
  const side = async (x, pick, icon, label) => {
    if (!pick) return;
    const p = P(pick.id);
    circle(g, await photo(p), x, 860, 62, '#dfe6ec');
    g.fillStyle = '#fff'; g.font = `800 34px ${D}`; g.fillText(fit(g, p.name.toUpperCase(), 380), x, 962);
    g.fillStyle = '#94a59b'; g.font = `600 26px ${BODY}`; g.fillText(`${icon} ${label}`, x, 998);
  };
  await side(W * 0.27, res.gk, '🧤', T.mBestGk);
  await side(W * 0.73, res.def, '🛡️', T.mBestDef);

  // ranking: two columns of five
  const rows = res.rank.slice(0, 10), colW = 440, top = 1036, rowH = 50;
  rows.forEach((r, i) => {
    const col = i < 5 ? 0 : 1, x = col ? W / 2 + 20 : 80, yy = top + (i % 5) * rowH;
    g.textAlign = 'left';
    g.fillStyle = i === 0 ? '#f2c14e' : i < 3 ? '#dfe6ec' : '#94a59b'; g.font = `800 34px ${D}`; g.fillText(String(i + 1), x, yy + 34);
    g.fillStyle = '#eef3ef'; g.font = `700 32px ${BODY}`; g.fillText(fit(g, P(r.id).name, colW - 150), x + 50, yy + 34);
    g.textAlign = 'right'; g.fillStyle = '#f2c14e'; g.font = `800 36px ${D}`; g.fillText(fmt(r.avg), x + colW - 20, yy + 34);
  });
  g.textAlign = 'center'; g.fillStyle = 'rgba(148,165,155,.8)'; g.font = `500 24px ${BODY}`;
  g.fillText(T.shareFoot, W / 2, H - 22);

  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  const file = new File([blob], `kora-match-${match.n}.png`, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: T.mName(match.n), text: `🏆 ${T.mMotm}: ${m.name} (${fmt(res.motm.avg)})` }); return 'shared'; }
    catch (e) { if (e && e.name === 'AbortError') return 'cancel'; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'downloaded';
}
