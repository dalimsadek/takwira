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
      <div class="f"><label for="lPass">${esc(T.loginPass)}</label><div class="pw"><input id="lPass" name="password" type="password" autocomplete="current-password" required><button type="button" class="eye" id="lEye" aria-pressed="false" aria-label="${esc(T.showPass)}" title="${esc(T.showPass)}"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path class="slash" d="M4 4l16 16"/></svg></button></div></div>
      <p class="lerr" id="lErr" role="alert" hidden></p>
      <button class="btn pri" type="submit" id="lGo">${esc(T.loginGo)}</button>
    </form>`;
    document.body.appendChild(box);
    document.body.classList.add('locked');
    const f = box.querySelector('form'), u = box.querySelector('#lUser'), pw = box.querySelector('#lPass');
    const err = box.querySelector('#lErr'), go = box.querySelector('#lGo');
    setTimeout(() => u.focus(), 50);
    // eye button: show / hide the password
    const eye = box.querySelector('#lEye');
    eye.addEventListener('click', () => {
      const show = pw.type === 'password';
      pw.type = show ? 'text' : 'password';
      eye.setAttribute('aria-pressed', String(show));
      eye.title = eye.ariaLabel = show ? T.hidePass : T.showPass;
      pw.focus();
    });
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
