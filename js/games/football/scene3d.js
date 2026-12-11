// 3D stadium for football: striped pitch, goals, stands full of fans, ad boards, floodlights.
// Units: the pitch is 40 long (x) and 26 wide (z). Team A defends x = -20, team B x = +20.

const L = 40, Wd = 26;
const ADS = ['KORA TEAM DRAW', 'LABLEBI ENERGY', 'KASKROUT AIRWAYS', 'CHAKCHOUKA MOBILE', 'HARISSA POWER', 'BAMBALOUNI BANK'];

function paintPitch(g, w, h) {
  const m = 0.075; // margin around the lines, as a share of the texture
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#2b7a37' : '#317f3d'; g.fillRect(i * w / 14, 0, w / 14 + 1, h); }
  const x0 = w * m, y0 = h * m, x1 = w - x0, y1 = h - y0, pw = x1 - x0, ph = y1 - y0;
  g.strokeStyle = 'rgba(255,255,255,.92)'; g.lineWidth = 4;
  g.strokeRect(x0, y0, pw, ph);
  g.beginPath(); g.moveTo(w / 2, y0); g.lineTo(w / 2, y1); g.stroke();
  g.beginPath(); g.arc(w / 2, h / 2, ph * 0.17, 0, Math.PI * 2); g.stroke();
  for (const s of [0, 1]) {
    const bx = s ? x1 - pw * 0.15 : x0, sx = s ? x1 - pw * 0.06 : x0;
    g.strokeRect(bx, h / 2 - ph * 0.3, pw * 0.15, ph * 0.6);
    g.strokeRect(sx, h / 2 - ph * 0.14, pw * 0.06, ph * 0.28);
    g.beginPath(); g.arc(s ? x1 - pw * 0.11 : x0 + pw * 0.11, h / 2, 3, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  }
  g.beginPath(); g.arc(w / 2, h / 2, 4, 0, Math.PI * 2); g.fill();
}

function paintCrowd(g, w, h) {
  g.fillStyle = '#121a22'; g.fillRect(0, 0, w, h);
  const cols = ['#e8283f', '#ffffff', '#e8283f', '#f2c14e', '#2f63ff', '#e8283f', '#d9d9d9', '#1b1b1b'];
  for (let y = 4; y < h; y += 9) for (let x = 3; x < w; x += 7) {
    g.fillStyle = cols[(Math.random() * cols.length) | 0];
    g.beginPath(); g.arc(x + Math.random() * 2, y + Math.random() * 2, 2.6, 0, Math.PI * 2); g.fill();
  }
}

function paintAds(g, w, h) {
  g.fillStyle = '#0b0f14'; g.fillRect(0, 0, w, h);
  g.font = '800 46px "Saira Condensed", "Arial Narrow", sans-serif'; g.textBaseline = 'middle';
  let x = 20, i = 0;
  while (x < w) {
    const t = ADS[i++ % ADS.length];
    g.fillStyle = i % 2 ? '#e8283f' : '#f2c14e'; g.fillText(t, x, h / 2);
    x += g.measureText(t).width + 60;
  }
}

function paintNet(g, w, h) {
  g.clearRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2;
  for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
}

function goal(T, x) {
  const grp = new T.Group(), white = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 });
  const post = () => new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 1.9, 12), white);
  const a = post(), b = post(); a.position.set(0, 0.95, -2.3); b.position.set(0, 0.95, 2.3);
  const bar = new T.Mesh(new T.CylinderGeometry(0.09, 0.09, 4.6, 12), white); bar.rotation.x = Math.PI / 2; bar.position.y = 1.9;
  [a, b, bar].forEach(m => { m.castShadow = true; grp.add(m); });
  grp.position.x = x;
  return grp;
}

export const footballScene = {
  build(st) {
    const T = st.T;
    st.scene.background = new T.Color(0x05090d);
    st.scene.fog = new T.Fog(0x05090d, 75, 170);

    st.add(new T.HemisphereLight(0xcfe3ff, 0x0d2414, 0.65));
    const sun = new T.DirectionalLight(0xffffff, 1.0);
    sun.position.set(18, 42, 22); sun.castShadow = true;
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 24, bottom: -24, near: 1, far: 120 });
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005;
    st.add(sun);

    const ground = st.add(new T.Mesh(new T.PlaneGeometry(200, 160), new T.MeshStandardMaterial({ color: 0x0c2615, roughness: 1 })));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true;

    const pw = L / (1 - 0.15), ph = Wd / (1 - 0.15);
    const pitch = st.add(new T.Mesh(new T.PlaneGeometry(pw, ph), new T.MeshStandardMaterial({ map: st.canvasTexture(2048, 1340, paintPitch), roughness: 0.95 })));
    pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true;

    st.add(goal(T, -L / 2)); st.add(goal(T, L / 2));
    const netTex = st.canvasTexture(256, 128, paintNet);
    for (const s of [-1, 1]) {
      const net = st.add(new T.Mesh(new T.BoxGeometry(1.4, 1.9, 4.6), new T.MeshBasicMaterial({ map: netTex, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false })));
      net.position.set(s * (L / 2 + 0.7), 0.95, 0);
    }

    // ad boards around the pitch, scrolling
    const adTex = st.canvasTexture(2048, 96, paintAds, [1, 1]);
    adTex.wrapS = T.RepeatWrapping;
    st.adTex = adTex;
    const adMat = new T.MeshBasicMaterial({ map: adTex });
    for (const s of [-1, 1]) {
      const b = st.add(new T.Mesh(new T.BoxGeometry(pw, 0.9, 0.15), adMat)); b.position.set(0, 0.45, s * (ph / 2 + 0.6));
      const e = st.add(new T.Mesh(new T.BoxGeometry(0.15, 0.9, ph), adMat)); e.position.set(s * (pw / 2 + 0.6), 0.45, 0);
    }

    // stands: stepped tiers on all four sides
    const crowdTex = st.canvasTexture(1024, 256, paintCrowd, [3, 1]);
    const crowd = new T.MeshStandardMaterial({ map: crowdTex, roughness: 1 });
    const roof = new T.MeshStandardMaterial({ color: 0x1a222c, roughness: 0.8 });
    for (let i = 0; i < 6; i++) {
      const d = 2, h = 1.1, off = 3 + i * d;
      for (const s of [-1, 1]) {
        const long = st.add(new T.Mesh(new T.BoxGeometry(pw + 8 + i * 4, h * (i + 1), d), crowd));
        long.position.set(0, h * (i + 1) / 2, s * (ph / 2 + off)); long.receiveShadow = true;
        const end = st.add(new T.Mesh(new T.BoxGeometry(d, h * (i + 1), ph + 6 + i * 4), crowd));
        end.position.set(s * (pw / 2 + off), h * (i + 1) / 2, 0);
      }
    }
    for (const s of [-1, 1]) { const r = st.add(new T.Mesh(new T.BoxGeometry(pw + 34, 0.4, 8), roof)); r.position.set(0, 9.5, s * (ph / 2 + 13)); }

    // floodlights
    const pole = new T.MeshStandardMaterial({ color: 0x2a323c, metalness: 0.6, roughness: 0.4 });
    const lamp = new T.MeshBasicMaterial({ color: 0xffffff });
    const glowTex = st.canvasTexture(128, 128, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,255,240,1)'); r.addColorStop(1, 'rgba(255,255,240,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const p = st.add(new T.Mesh(new T.CylinderGeometry(0.25, 0.4, 20, 10), pole)); p.position.set(sx * (pw / 2 + 16), 10, sz * (ph / 2 + 15));
      const head = st.add(new T.Mesh(new T.BoxGeometry(3, 1.6, 0.4), lamp)); head.position.set(sx * (pw / 2 + 16), 20.5, sz * (ph / 2 + 15)); head.lookAt(0, 0, 0);
      const glow = st.add(new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false })));
      glow.scale.set(9, 9, 1); glow.position.copy(head.position);
    }
  },

  animate(st, t) { if (st.adTex) st.adTex.offset.x = (t * 0.03) % 1; },

  cardWidth: 3.6,
  camera: portrait => portrait ? { radius: 60, polar: 0.74, yaw: -Math.PI / 2, y: 0 } : { radius: 40, polar: 0.98, yaw: 0, y: 1 },

  /** Where each player stands: keeper deep, then defenders, then attackers. */
  place(ea, eb) {
    const depth = [17.5, 11, 4.5], out = [];
    for (const [ev, side] of [[ea, 'a'], [eb, 'b']]) {
      ev.lines.forEach((line, li) => line.forEach((id, i) => {
        const x = (side === 'a' ? -1 : 1) * depth[li];
        // players of one line stand side by side across the pitch, about 9 apart
        const step = line.length > 1 ? Math.min(9, 18 / (line.length - 1)) : 0;
        const z = (i - (line.length - 1) / 2) * step;
        out.push({ id, side, role: ev.roles[id], x, z });
      }));
    }
    return out;
  },
};
