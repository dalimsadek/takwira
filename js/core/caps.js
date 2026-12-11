// Where the app saves, in this order:
//   1. Claude page runtime (the claude.ai artifact): shared database + photo store, no login
//   2. The app's own backend (Cloudflare, worker/index.js): shared database + photo store, with login
//   3. Nothing answers: this browser only
import { cloudAvailable, createCloud } from './cloud.js';

const wait = (ms) => new Promise(r => setTimeout(() => r(null), ms));

export async function getCaps(timeoutMs = 10000, { onSignedOut } = {}) {
  const c = window.claude;
  if (c && typeof c.use === 'function') {
    const db = await Promise.race([c.use('db').catch(() => null), wait(timeoutMs)]);
    const assets = db ? await Promise.race([c.use('assets').catch(() => null), wait(3000)]) : null;
    return { db, assets, auth: null };
  }
  if (await cloudAvailable()) {
    const cloud = createCloud({ onSignedOut });
    return { db: cloud.db, assets: cloud.assets, auth: cloud.auth };
  }
  return { db: null, assets: null, auth: null };
}
