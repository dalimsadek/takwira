// Local test server: the static app + the real Cloudflare Worker (worker/index.js),
// with Node's built-in SQLite standing in for D1. No Cloudflare account needed.
//
//   node dev/server.mjs            → http://localhost:8787   (data in dev/local.sqlite)
//   node dev/server.mjs --fresh    → start with an empty database
import http from 'node:http';
import { readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DB_FILE = join(ROOT, 'dev', 'local.sqlite');
const PORT = Number(process.env.PORT) || 8787;
if (process.argv.includes('--fresh') && existsSync(DB_FILE)) await rm(DB_FILE);

/* ---- a small D1 look-alike over node:sqlite ---- */
const sqlite = new DatabaseSync(DB_FILE);
const toSql = v => v instanceof ArrayBuffer ? Buffer.from(v) : ArrayBuffer.isView(v) ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : v;
const fromRow = r => {
  if (!r) return null;
  const o = {};
  for (const [k, v] of Object.entries(r)) o[k] = v instanceof Uint8Array ? [...v] : v;   // D1 returns BLOBs as number arrays
  return o;
};
function prepare(sql) {
  const make = args => ({
    bind: (...a) => make(a.map(toSql)),
    async first() { return fromRow(sqlite.prepare(sql).get(...args)); },
    async all() { return { results: sqlite.prepare(sql).all(...args).map(fromRow), success: true }; },
    async run() { sqlite.prepare(sql).run(...args); return { success: true }; },
  });
  return make([]);
}
const DB = { prepare, async batch(list) { const out = []; for (const s of list) out.push(await s.run()); return out; } };
const env = { DB, SESSION_SECRET: 'local-dev-secret-only' };

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const HIDDEN = /^\/(worker|dev|wrangler\.toml|\.)/;

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/_blob/')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const body = ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks);
      const r = await worker.fetch(new Request(url, { method: req.method, headers: req.headers, body }), env);
      res.writeHead(r.status, Object.fromEntries(r.headers));
      res.end(Buffer.from(await r.arrayBuffer()));
      return;
    }
    let p = normalize(decodeURIComponent(url.pathname)).replace(/\\/g, '/');
    if (p.endsWith('/')) p += 'index.html';
    if (HIDDEN.test(p)) { res.writeHead(404); res.end('Not found'); return; }   // same as .assetsignore
    const file = join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(data);
  } catch (e) {
    res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(e.code === 'ENOENT' ? 'Not found' : String(e));
  }
}).listen(PORT, () => console.log(`Kora Team Draw (local backend) on http://localhost:${PORT}`));
