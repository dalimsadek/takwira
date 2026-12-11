// Generic 3D stage (three.js r128, loaded as a global script in index.html).
// The stage owns the renderer, camera, lights, the player cards and clicks.
// Each game only builds its own surroundings (pitch, table…) and says where players stand.
import { cardCanvas } from './cardTexture.js';
import { getLang, nickOf } from './lang.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const easeOutBack = t => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

export function webglAvailable() {
  if (!window.THREE) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}

export class Stage {
  constructor(host, { onPick }) {
    const T = this.T = window.THREE;
    this.host = host; this.onPick = onPick;
    this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.outputEncoding = T.sRGBEncoding;
    this.renderer.toneMapping = T.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(38, 1, 0.1, 600);
    this.env = new T.Group(); this.cards = new T.Group();
    this.scene.add(this.env, this.cards);

    this.view = { radius: 40, polar: 1.0, yaw: 0, y: 0 };   // set by the game
    this.drag = 0; this.zoom = 1; this.swoop = 0; this.portrait = false;
    this.pickables = []; this.drops = []; this.key = '';
    this._bindPointer(); this._resize();
    new ResizeObserver(() => this._resize()).observe(host);
    this.visible = true;
    new IntersectionObserver(es => { this.visible = es[0].isIntersecting; }).observe(host);
    this._t0 = performance.now();
    const loop = now => { requestAnimationFrame(loop); if (this.visible && !document.hidden) this._frame(now); };
    requestAnimationFrame(loop);
  }

  /** Rebuild the surroundings for a game. */
  setGame(game) {
    this._clear(this.env);
    this.scene.fog = null;
    this.adTex = null;
    this.game = game;
    game.scene3d.build(this);
    this._clear(this.cards); this.pickables = []; this.drops = [];
    this.key = ''; this.sig = '';
    this._applyView();
  }

  setPortrait(on) { this.portrait = on; this._applyView(); }

  _applyView() {
    if (!this.game) return;
    const v = this.game.scene3d.camera(this.portrait);
    Object.assign(this.view, v);
  }

  /**
   * Place the players. list: [{ player, side, role, ovr, tier, x, z }].
   * key: changes when a new draw happens (cards then drop in); same key just refreshes.
   */
  setPlayers(list, drawKey) {
    const sig = drawKey + '|' + getLang() + '|' + list.map(s => [s.player.id, s.player.name, nickOf(s.player), s.ovr, s.role, s.x, s.z, s.player.photo, s.player.avatar3d, s.player.av, s.side].join(',')).join(';');
    if (sig === this.sig) return;
    const fresh = drawKey !== this.key;
    this.sig = sig; this.key = drawKey;
    this._clear(this.cards); this.pickables = []; this.drops = [];
    const T = this.T, now = performance.now();
    list.forEach((s, i) => {
      const { canvas, ready } = cardCanvas(s.player, s);
      const tex = new T.CanvasTexture(canvas);
      tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
      ready.then(() => { tex.needsUpdate = true; });
      const w = this.game?.scene3d.cardWidth || 3.2, h = w * 360 / 256;
      const card = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: T.DoubleSide }));
      card.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: tex, alphaTest: 0.4 });
      card.castShadow = true;
      card.position.set(0, h / 2 + 0.35, 0);
      const ring = new T.Mesh(new T.RingGeometry(w * 0.4, w * 0.54, 40), new T.MeshBasicMaterial({ color: s.side === 'a' ? 0xe8283f : 0x2f63ff, transparent: true, opacity: 0.9, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
      const glow = new T.Mesh(new T.CircleGeometry(w * 0.54, 40), new T.MeshBasicMaterial({ color: s.side === 'a' ? 0xe8283f : 0x2f63ff, transparent: true, opacity: 0.22 }));
      glow.rotation.x = -Math.PI / 2; glow.position.y = 0.02;
      const g = new T.Group(); g.add(card, ring, glow);
      g.position.set(s.x, 0, s.z);
      g.userData = { id: s.player.id, card };
      card.userData.id = ring.userData.id = s.player.id;
      this.cards.add(g); this.pickables.push(card, ring);
      if (fresh && !reduced.matches) { g.position.y = 14; this.drops.push({ g, start: now + 250 + i * 110, dur: 700 }); }
    });
    if (fresh && !reduced.matches && list.length) this.swoop = now;
  }

  /* ---- helpers for game builders ---- */
  add(obj) { this.env.add(obj); return obj; }

  canvasTexture(w, h, paint, repeat) {
    const T = this.T, c = document.createElement('canvas'); c.width = w; c.height = h;
    paint(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
    return t;
  }

  /* ---- internals ---- */
  _clear(group) {
    for (const o of [...group.children]) {
      group.remove(o);
      o.traverse(n => {
        n.geometry?.dispose();
        const ms = Array.isArray(n.material) ? n.material : n.material ? [n.material] : [];
        ms.forEach(m => { m.map?.dispose(); m.dispose(); });
      });
    }
  }

  _resize() {
    const w = this.host.clientWidth || 1, h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  _bindPointer() {
    const el = this.renderer.domElement, ray = new this.T.Raycaster(), v = new this.T.Vector2();
    let down = null, moved = 0;
    const hit = e => {
      const r = el.getBoundingClientRect();
      v.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v, this.camera);
      return ray.intersectObjects(this.pickables, false)[0];
    };
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, drag: this.drag }; moved = 0; });
    el.addEventListener('pointermove', e => {
      if (down) { moved = Math.abs(e.clientX - down.x); this.drag = down.drag - (e.clientX - down.x) * 0.006; this.drag = Math.max(-1.1, Math.min(1.1, this.drag)); }
      el.style.cursor = hit(e) ? 'pointer' : down ? 'grabbing' : 'grab';
    });
    const up = e => { if (down && moved < 6) { const h = hit(e); if (h) this.onPick(h.object.userData.id); } down = null; };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointerleave', () => { down = null; });
    el.addEventListener('pointercancel', () => { down = null; });
    el.style.touchAction = 'pan-y';   // vertical swipes still scroll the page
  }

  _frame(now) {
    const t = (now - this._t0) / 1000, v = this.view;
    // gentle broadcast sway unless the user dragged
    const sway = reduced.matches ? 0 : Math.sin(t * 0.18) * 0.12;
    let radius = v.radius * this.zoom, polar = v.polar;
    if (this.swoop) {
      const k = Math.min(1, (now - this.swoop) / 1600), e = easeInOut(k);
      radius *= 1 + (1 - e) * 0.55; polar -= (1 - e) * 0.35;
      if (k >= 1) this.swoop = 0;
    }
    const yaw = v.yaw + this.drag + sway;
    this.camera.position.set(Math.sin(yaw) * Math.sin(polar) * radius, Math.cos(polar) * radius + v.y, Math.cos(yaw) * Math.sin(polar) * radius);
    this.camera.lookAt(0, v.y, 0);

    for (const d of this.drops) {
      const k = Math.max(0, Math.min(1, (now - d.start) / d.dur));
      d.g.position.y = 14 * (1 - easeOutBack(k));
      if (k < 1) d.g.position.y = Math.max(-0.4, d.g.position.y);
    }
    this.drops = this.drops.filter(d => now < d.start + d.dur);

    // cards turn to face the camera around their vertical axis
    const cp = this.camera.position;
    for (const g of this.cards.children) g.rotation.y = Math.atan2(cp.x - g.position.x, cp.z - g.position.z);
    this.game?.scene3d.animate?.(this, t);
    this.renderer.render(this.scene, this.camera);
  }
}
