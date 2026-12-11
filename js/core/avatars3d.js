// 3D avatars matched to players by name.
// Two ways to give a player a 3D avatar:
//   1. In the app: "Avatars 3D" button, pick many files at once, each file named after a player (aziz.png).
//   2. In the project: drop avatars/<name>.png next to index.html and republish. Found automatically.

/** "Skander Ben Ali" -> "skanderbenali", "Amine.png" -> "amine". Accents and spaces ignored. */
export const slug = s => String(s || '').replace(/\.[a-z0-9]+$/i, '').normalize('NFD')
  .replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');

/** Pair uploaded files with players: exact name first, then first name only. */
export function matchFiles(files, players) {
  const byFull = new Map(players.map(p => [slug(p.name), p]));
  const byFirst = new Map();
  for (const p of players) { const f = slug(String(p.name).split(/\s+/)[0]); if (!byFirst.has(f)) byFirst.set(f, p); }
  const matched = [], unmatched = [];
  for (const file of files) {
    const s = slug(file.name), p = byFull.get(s) || byFirst.get(s);
    if (p) matched.push({ file, player: p }); else unmatched.push(file.name);
  }
  return { matched, unmatched };
}

/* ---- avatars/<name>.<ext> files shipped with the app ---- */
const EXT = ['png'];   // avatars/<name>.png only, so each player costs one quick check
const found = new Map();   // slug -> url or '' (not there)
let onFound = () => {};
export const whenFolderAvatarFound = fn => { onFound = fn; };

function probe(s) {
  found.set(s, '');
  let i = 0;
  const next = () => {
    if (i >= EXT.length) return;
    const url = `avatars/${s}.${EXT[i++]}`, img = new Image();
    img.onload = () => { found.set(s, url); onFound(); };
    img.onerror = next;
    img.src = url;
  };
  next();
}

/** URL of a shipped avatar for this name, or '' (checks in the background the first time). */
export function folderAvatar(name) {
  const s = slug(name);
  if (!s) return '';
  if (!found.has(s)) probe(s);
  return found.get(s);
}
