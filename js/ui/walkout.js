// FIFA-style "walkout" after a player logs in:
// lights â†’ his position â†’ his rating â†’ his card spins in â†’ it drops next to his teammates.
// Tap anywhere (after a moment) to skip. Resolves when it closes.
import { esc } from '../core/util.js';
import { face } from '../core/photos.js';
import { bigCard, tier } from './cards.js';
import { T } from './text.js';
import { tr, teamName } from '../core/lang.js';
import { level, level99, fmt } from '../core/level.js';

function teamOf(game, store, id) {
  const d = store.draw && Array.isArray(store.draw.a) ? store.draw : null;
  for (const side of ['a', 'b']) {
    if (d && d[side].includes(id)) {
      const mates = d[side].filter(x => x !== id && store.byId.has(x)).map(x => store.byId.get(x));
      return { side, name: teamName(d, side, tr(game.sideNames[side === 'a' ? 0 : 1])), mates };
    }
  }
  const others = store.players.filter(p => p.id !== id).sort(() => Math.random() - 0.5).slice(0, 4);
  return { side: 'a', name: T.woSquad, mates: others };
}

const mini = (p, game, me) => {
  const o = level99(p, game);
  return `<div class="wom ${tier(o)}${me ? ' me' : ''}"><span class="wo-o">${fmt(level(p, game))}<small>${esc(game.position(p))}</small></span><span class="wo-f">${face(p)}</span><b>${esc(p.name)}</b></div>`;
};

export function playWalkout({ game, store, player, first }) {
  return new Promise(resolve => {
    const o = level99(player, game), pos = game.position(player), t = tier(o);
    const team = teamOf(game, store, player.id);
    const row = team.mates.slice(0, 4).map(p => mini(p, game, false));
    row.splice(Math.floor(row.length / 2), 0, mini(player, game, true));   // his card in the middle of his team

    const el = document.createElement('div');
    el.className = `wo ${t} side-${team.side}`;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', T.woAria(player.name));
    el.innerHTML = `
      <div class="wo-bg"></div><div class="wo-beam l"></div><div class="wo-beam r"></div>
      <div class="wo-spark">${'<i></i>'.repeat(18)}</div>
      <div class="wo-tag">${esc(first ? T.woNew : T.woBack)}</div>
      <div class="wo-pos">${esc(pos)}</div>
      <div class="wo-ovr">${fmt(level(player, game))}</div>
      <div class="wo-card">${bigCard(player, game, true)}</div>
      <div class="wo-team">
        <h2>${esc(team.name)}</h2>
        <p>${esc(team.mates.length ? T.woWith : T.woAlone)}</p>
        <div class="wo-row">${row.join('')}</div>
        <button class="btn pri" type="button" data-wo-go>${esc(T.woGo)}</button>
      </div>`;
    document.body.appendChild(el);
    document.body.classList.add('locked');

    const born = Date.now();
    let closed = false;
    const close = () => {
      if (closed) return; closed = true;
      el.classList.add('wo-out');
      setTimeout(() => { el.remove(); document.body.classList.remove('locked'); resolve(); }, 500);
    };
    el.addEventListener('click', e => {
      if (e.target.closest('[data-wo-go]')) return close();
      if (Date.now() - born > 900) {
        // first tap jumps to the end, second tap closes
        if (!el.classList.contains('wo-end')) el.classList.add('wo-end'); else close();
      }
    });
    addEventListener('keydown', function k(e) { if (e.key === 'Escape') { removeEventListener('keydown', k); close(); } });
    setTimeout(() => el.classList.add('wo-end'), 5200);
    setTimeout(close, 14000);
  });
}
