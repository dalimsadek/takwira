// Change someone's password in worker/users.js.
//
//   node worker/set-password.mjs ahmed NewPassword123
//
// Only the hash is written to the file. Then push to GitHub (or run npx wrangler deploy)
// and the new password works; the old one stops working.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const [username, password] = process.argv.slice(2);
if (!username || !password) {
  console.log('Usage: node worker/set-password.mjs <username> <new password>');
  process.exit(1);
}
if (password.length < 4) { console.log('Password too short (4 characters at least).'); process.exit(1); }

const file = join(dirname(fileURLToPath(import.meta.url)), 'users.js');
const text = readFileSync(file, 'utf8');
const user = username.trim().toLowerCase();
const line = new RegExp(`(username:\\s*'${user.replace(/[^\w-]/g, '')}'[^\\n]*?pass:\\s*')[0-9a-f]{64}(')([^\\n]*)`);
if (!line.test(text)) { console.log(`No user "${user}" in worker/users.js.`); process.exit(1); }

const hash = createHash('sha256').update('kora-team-draw:' + password).digest('hex');
// write the new hash and drop any old "// password" comment on that line
writeFileSync(file, text.replace(line, (_, a, b, rest) => a + hash + b + rest.replace(/\s*\/\/.*$/, '')), 'utf8');
console.log(`Password changed for ${user}. Now push to GitHub so Cloudflare uses it.`);
