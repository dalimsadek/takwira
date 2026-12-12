// Add / edit player dialog. Builds its rating sliders from the current game's stats.
// Two pictures per player: a real photo and a 3D avatar (PNG with transparent background works best).
import { $, esc, uid, toast } from '../core/util.js';
import { avatar, newAvatarSeed } from '../core/avatar.js';
import { safeSrc, shrink, shrinkAvatar, storePhoto, dropPhoto } from '../core/photos.js';
import { folderAvatar } from '../core/avatars3d.js';
import { normalize } from '../core/store.js';
import { T } from './text.js';
import { tr, nickOf, setBanter } from '../core/lang.js';
import { ten } from '../core/level.js';

export function createEditor({ getGame, getStore, beforeOpen }) {
  const dlg = $('#editDlg');
  let ed = null, delArmedAt = 0;

  const statsNow = () => {
    const o = {};
    for (const s of getGame().stats) o[s.key] = Math.min(99, Number($('#s_' + s.key).value));   // slider top (100) = 9.9
    return o;
  };

  function preview() {
    const game = getGame(), photo = ed.photo.data || ed.photo.url, av = ed.av3.data || ed.av3.url, s = statsNow();
    $('#fPrev').innerHTML = safeSrc(photo) ? `<img src="${esc(photo)}" alt="">` : avatar(ed.seed);
    $('#fNoPhoto').hidden = !safeSrc(photo);
    const fromFolder = !av && ed.name ? folderAvatar(ed.name) : '';
    $('#fAvPrev').innerHTML = safeSrc(av || fromFolder) ? `<img src="${esc(av || fromFolder)}" alt="">` : '<span style="display:grid;place-items:center;height:100%;font:700 20px var(--display);color:var(--muted)">3D</span>';
    $('#fNoAv').hidden = !safeSrc(av);
    for (const st of game.stats) $('#o_' + st.key).textContent = ten(s[st.key]);
    $('#fDerived').textContent = T.derived(game.position(s), ten(game.overall(s)));
  }

  const pic = (url, id) => ({ url: url || '', id: id || '', blob: null, data: '', cleared: false });

  /** limited: a player editing his own card (photo only; his level comes from his friends' votes; the server enforces the same). */
  function open(player, { limited = false } = {}) {
    const game = getGame();
    ed = { limited: !!(limited && player), id: player?.id || null, name: player?.name || '', seed: player?.av || newAvatarSeed(), photo: pic(player?.photo, player?.photoId), av3: pic(player?.avatar3d, player?.avatar3dId) };
    $('#eTitle').textContent = player ? T.editPlayer : T.addPlayer(tr(game.label));
    $('#fName').value = ed.name;
    $('#fStats').innerHTML = `<span class="lbl">${T.ratings}</span>` + game.stats.map(s => {
      const v = Math.round((player ? player[s.key] : 50) / 5) * 5;
      return `<div class="sl"><label for="s_${s.key}">${esc(tr(s.label))}</label><input type="range" id="s_${s.key}" min="10" max="100" step="5" value="${v}"><output id="o_${s.key}">${ten(Math.min(99, v))}</output></div>`;
    }).join('');
    $('#fDel').hidden = !player || ed.limited; $('#fDel').textContent = T.del; delArmedAt = 0;
    $('#fName').disabled = ed.limited;
    $('#fAvPrev').closest('.photo').hidden = ed.limited;
    $('#fStats').hidden = $('#fDerived').hidden = ed.limited;
    $('#fPhoto').value = ''; $('#fAv').value = '';
    preview();
    beforeOpen?.();
    dlg.showModal(); (ed.limited ? $('#fSave') : $('#fName')).focus();
  }

  $('#fStats').addEventListener('input', preview);

  const picker = (input, key, fn) => $(input).addEventListener('change', async e => {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    try { const r = await fn(f); Object.assign(ed[key], { blob: r.blob, data: r.data, cleared: false }); preview(); }
    catch (err) { toast(T.badPhoto); }
  });
  picker('#fPhoto', 'photo', shrink);
  picker('#fAv', 'av3', shrinkAvatar);
  $('#fNoPhoto').addEventListener('click', () => { Object.assign(ed.photo, pic(), { cleared: true }); preview(); });
  $('#fNoAv').addEventListener('click', () => { Object.assign(ed.av3, pic(), { cleared: true }); preview(); });

  /** Resolve a picture slot to {url, id}: keep, clear, or upload the new file. */
  async function settle(slot, assets) {
    if (slot.blob) { const r = await storePhoto(assets, { blob: slot.blob, data: slot.data }); return { url: r.photo, id: r.photoId }; }
    return slot.cleared ? { url: '', id: '' } : { url: slot.url, id: slot.id };
  }

  $('#editForm').addEventListener('submit', async e => {
    e.preventDefault();
    const game = getGame(), store = getStore();
    const name = ed.limited ? (store.byId.get(ed.id)?.name || ed.name) : $('#fName').value.trim();
    if (!name) { $('#fName').focus(); toast(T.needName); return; }
    const btn = $('#fSave'); btn.disabled = true; btn.textContent = T.saving;
    try {
      const old = ed.id ? store.byId.get(ed.id) : null, id = ed.id || uid();
      const s = ed.limited && old ? Object.fromEntries(game.stats.map(st => [st.key, old[st.key]])) : statsNow();
      const ph = await settle(ed.photo, store.assets), av = await settle(ed.av3, store.assets);
      if (!ed.limited && old?.photoId && old.photoId !== ph.id) dropPhoto(store.assets, old.photoId);
      if (!ed.limited && old?.avatar3dId && old.avatar3dId !== av.id) dropPhoto(store.assets, old.avatar3dId);

      const p = normalize(game, { ...(old || {}), name, ...s, photo: ph.url, photoId: ph.id, avatar3d: av.url, avatar3dId: av.id, av: ed.seed, on: old ? old.on : true, ts: old ? old.ts : Date.now() }, id);
      const statsChanged = !old || game.stats.some(st => old[st.key] !== s[st.key]);
      if (!ed.limited) setBanter(game, p, {
        nick: !p.nick || !p.nickAr || (old && game.position(old) !== game.position(p)),
        roast: !p.roast || !p.roastAr || statsChanged,
        others: store.players,
      });
      dlg.close();
      await store.savePlayer(p);
      toast(old ? T.updated : nickOf(p) ? T.joined(name, nickOf(p)) : T.joinedPlain(name));
    } finally { btn.disabled = false; btn.textContent = T.save; }
  });

  $('#fName').addEventListener('change', () => { ed.name = $('#fName').value.trim(); preview(); });

  $('#fDel').addEventListener('click', async () => {
    const btn = $('#fDel');
    if (Date.now() - delArmedAt > 3000) { delArmedAt = Date.now(); btn.textContent = T.delAgain; return; }
    const store = getStore(), p = store.byId.get(ed.id);
    dlg.close();
    if (p) {
      await store.removePlayer(p);
      dropPhoto(store.assets, p.photoId); dropPhoto(store.assets, p.avatar3dId);
      toast(T.removed(p.name));
    }
  });

  return { open };
}
