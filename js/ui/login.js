// Login screen (only when the app runs on its own backend, e.g. Cloudflare).
// Resolves with {user, first} once someone is signed in.
import { esc } from '../core/util.js';
import { T } from './text.js';

export function showLogin(auth) {
  return new Promise(resolve => {
    const box = document.createElement('div');
    box.className = 'login';
    box.innerHTML = `<form class="lcard" novalidate autocomplete="on">
      <div class="lbrand"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" fill="#f2c14e" stroke="#060a0c" stroke-width="2"/><path d="M20 11l7 5-3 8h-8l-3-8z" fill="#060a0c"/></svg><b>Kora Team Draw</b></div>
      <h1>${esc(T.loginTitle)}</h1>
      <p>${esc(T.loginHelp)}</p>
      <div class="f"><label for="lUser">${esc(T.loginUser)}</label><input id="lUser" type="text" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
      <div class="f"><label for="lPass">${esc(T.loginPass)}</label><input id="lPass" name="password" type="password" autocomplete="current-password" required></div>
      <p class="lerr" id="lErr" role="alert" hidden></p>
      <button class="btn pri" type="submit" id="lGo">${esc(T.loginGo)}</button>
    </form>`;
    document.body.appendChild(box);
    document.body.classList.add('locked');
    const f = box.querySelector('form'), u = box.querySelector('#lUser'), pw = box.querySelector('#lPass');
    const err = box.querySelector('#lErr'), go = box.querySelector('#lGo');
    setTimeout(() => u.focus(), 50);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!u.value.trim() || !pw.value) { err.hidden = false; err.textContent = T.loginEmpty; return; }
      go.disabled = true; go.textContent = T.loginBusy; err.hidden = true;
      try {
        const r = await auth.login(u.value.trim().toLowerCase(), pw.value);
        box.classList.add('out');
        setTimeout(() => { box.remove(); document.body.classList.remove('locked'); }, 450);
        resolve(r);
      } catch (ex) {
        err.hidden = false;
        err.textContent = ex.status === 401 ? T.loginBad : T.loginDown;
        pw.select();
      } finally { go.disabled = false; go.textContent = T.loginGo; }
    });
  });
}
