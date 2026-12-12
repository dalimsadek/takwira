// Badges a player earns from the real matches. Pure functions: stats (from playerStats) in, badges out.
// Each badge: { id, icon, name: {lat, ar}, why: {lat, ar} }. Wording is darja, like the rest of the app.

const B = (id, icon, lat, ar, wLat, wAr) => ({ id, icon, name: { lat, ar }, why: { lat: wLat, ar: wAr } });

const LIST = [
  [s => s.motm >= 3, B('legend', '👑', 'Légende', 'ليجوند', '3 marrat Homme du match', '3 مرّات أوم دو ماتش')],
  [s => s.motm >= 1 && s.motm < 3, B('motm', '🏆', 'Homme du match', 'أوم دو ماتش', 'Tla3 Homme du match', 'طلع أوم دو ماتش')],
  [s => s.gk >= 2, B('wall', '🧱', 'El 7it', 'الحيط', 'A7sen gardien 2 marrat walla akther', 'أحسن ڨارديان مرّتين ولا أكثر')],
  [s => s.def >= 2, B('rock', '🛡️', 'Roc', 'روك', 'A7sen défense 2 marrat walla akther', 'أحسن ديفونس مرّتين ولا أكثر')],
  [s => s.hist.length && s.hist[s.hist.length - 1].avg >= 8, B('fire', '🔥', 'En feu', 'شاعل', 'Akther men 8 fel match lekher', 'أكثر من 8 في الماتش اللّخر')],
  [s => { const h = s.hist; return h.length >= 3 && h[h.length - 1].avg > h[h.length - 2].avg && h[h.length - 2].avg > h[h.length - 3].avg; },
    B('rising', '📈', 'Fi tla3', 'في طلوع', 'El note mta3ou tetla3 3 matchet wara ba3dhhom', 'النوط متاعو تطلع 3 ماتشات ورا بعضهم')],
  [s => s.all.length >= 3 && s.all.every(n => s.seen.includes(n)), B('always', '📅', 'Dima mawjoud', 'ديما موجود', 'Ja l kol el matchet', 'جا لكل الماتشات')],
  [s => s.all.length >= 3 && s.all.slice(-3).every(n => !s.seen.includes(n)), B('ghost', '👻', 'Ghayeb', 'غايب', 'Ma jech l 3 matchet lekhrin', 'ما جاش لـ3 ماتشات اللّخرين')],
];

export function badgesOf(stats) {
  if (!stats) return [];
  return LIST.filter(([test]) => { try { return !!test(stats); } catch (e) { return false; } }).map(([, b]) => b);
}
