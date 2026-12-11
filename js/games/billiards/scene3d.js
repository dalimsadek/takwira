// 3D pool hall: table under a hanging lamp, racked balls, a cue, players standing on each side.
// Units: floor at y = 0, felt at y = 2.4, table 20 long (x) and 10 wide (z).

const TL = 20, TW = 10, TOP = 2.4;
const BALLS = [0xf6c90e, 0x1f4fd8, 0xd61f35, 0x6a2c91, 0xf37021, 0x0f7b3a, 0x7a1f1f, 0x111111, 0xf6c90e, 0x1f4fd8, 0xd61f35, 0x6a2c91, 0xf37021, 0x0f7b3a, 0x7a1f1f];

function paintFloor(g, w, h) {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#2a1b12' : '#301f15'; g.fillRect(0, i * h / 16, w, h / 16 + 1); }
  g.globalAlpha = 0.15; g.fillStyle = '#000';
  for (let i = 0; i < 400; i++) g.fillRect(Math.random() * w, Math.random() * h, Math.random() * 60, 1);
}

export const billiardsScene = {
  build(st) {
    const T = st.T;
    st.scene.background = new T.Color(0x07070a);
    st.scene.fog = new T.Fog(0x07070a, 40, 90);
    st.add(new T.AmbientLight(0xffffff, 0.18));
    st.add(new T.HemisphereLight(0xffe2b0, 0x100808, 0.25));

    const lampLight = new T.SpotLight(0xffe7c2, 2.2, 40, 0.75, 0.5, 1.2);
    lampLight.position.set(0, 11, 0); lampLight.target.position.set(0, 0, 0);
    lampLight.castShadow = true; lampLight.shadow.mapSize.set(2048, 2048); lampLight.shadow.bias = -0.0004;
    st.add(lampLight); st.add(lampLight.target);

    const floor = st.add(new T.Mesh(new T.PlaneGeometry(90, 70), new T.MeshStandardMaterial({ map: st.canvasTexture(1024, 1024, paintFloor, [4, 4]), roughness: 0.85 })));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;

    const wood = new T.MeshStandardMaterial({ color: 0x5a3018, roughness: 0.45, metalness: 0.1 });
    const felt = new T.MeshStandardMaterial({ color: 0x147a6c, roughness: 0.95 });
    const cushion = new T.MeshStandardMaterial({ color: 0x0f6457, roughness: 0.9 });

    const bed = st.add(new T.Mesh(new T.BoxGeometry(TL, 0.4, TW), felt)); bed.position.y = TOP - 0.2; bed.receiveShadow = true;
    const body = st.add(new T.Mesh(new T.BoxGeometry(TL + 2.4, 1.1, TW + 2.4), wood)); body.position.y = TOP - 0.95; body.castShadow = true;
    for (const s of [-1, 1]) {
      const rl = st.add(new T.Mesh(new T.BoxGeometry(TL + 2.4, 0.5, 1.2), wood)); rl.position.set(0, TOP + 0.05, s * (TW / 2 + 0.6)); rl.castShadow = true;
      const rs = st.add(new T.Mesh(new T.BoxGeometry(1.2, 0.5, TW + 2.4), wood)); rs.position.set(s * (TL / 2 + 0.6), TOP + 0.05, 0); rs.castShadow = true;
      const cl = st.add(new T.Mesh(new T.BoxGeometry(TL, 0.3, 0.3), cushion)); cl.position.set(0, TOP + 0.1, s * (TW / 2 - 0.1));
      const cs = st.add(new T.Mesh(new T.BoxGeometry(0.3, 0.3, TW), cushion)); cs.position.set(s * (TL / 2 - 0.1), TOP + 0.1, 0);
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = st.add(new T.Mesh(new T.CylinderGeometry(0.45, 0.35, TOP - 1.3, 12), wood)); leg.position.set(sx * (TL / 2 - 0.6), (TOP - 1.3) / 2, sz * (TW / 2 - 0.6)); leg.castShadow = true;
    }
    const pocketMat = new T.MeshBasicMaterial({ color: 0x050505 });
    for (const [x, z] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) {
      const p = st.add(new T.Mesh(new T.CylinderGeometry(0.5, 0.5, 0.06, 20), pocketMat));
      p.position.set(x * (TL / 2 - 0.15), TOP + 0.01, z * (TW / 2 - 0.15));
    }

    const ball = (color, x, z) => {
      const b = st.add(new T.Mesh(new T.SphereGeometry(0.32, 24, 16), new T.MeshStandardMaterial({ color, roughness: 0.15, metalness: 0.05 })));
      b.position.set(x, TOP + 0.32, z); b.castShadow = true; return b;
    };
    let k = 0;
    for (let row = 0; row < 5; row++) for (let i = 0; i <= row; i++) ball(BALLS[k++], 4.5 + row * 0.56, (i - row / 2) * 0.66);
    ball(0xf5f2e8, -5, 0);

    const cue = st.add(new T.Mesh(new T.CylinderGeometry(0.06, 0.11, 13, 12), new T.MeshStandardMaterial({ color: 0xc89b62, roughness: 0.5 })));
    cue.rotation.z = Math.PI / 2; cue.rotation.y = 0.18; cue.position.set(-12.2, TOP + 0.45, 0.9); cue.castShadow = true;

    const shade = st.add(new T.Mesh(new T.CylinderGeometry(1.6, 3.2, 1.2, 32, 1, true), new T.MeshStandardMaterial({ color: 0x0e4a3f, side: T.DoubleSide, roughness: 0.6 })));
    shade.position.set(0, 10.5, 0);
    const bulb = st.add(new T.Mesh(new T.CircleGeometry(3.1, 32), new T.MeshBasicMaterial({ color: 0xfff1d6 })));
    bulb.rotation.x = Math.PI / 2; bulb.position.set(0, 9.92, 0);
    const wire = st.add(new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 8, 6), new T.MeshBasicMaterial({ color: 0x111111 })));
    wire.position.set(0, 15, 0);
  },

  cardWidth: 3.4,
  camera: portrait => portrait ? { radius: 40, polar: 0.82, yaw: -Math.PI / 2, y: 2 } : { radius: 33, polar: 1.02, yaw: 0, y: 2 },

  /** Each side stands along its short end of the table. */
  place(ea, eb) {
    const out = [];
    for (const [ev, side] of [[ea, 'a'], [eb, 'b']]) {
      const n = ev.order.length;
      ev.order.forEach((id, i) => out.push({ id, side, role: ev.roles[id], x: (side === 'a' ? -1 : 1) * 12.8, z: n === 1 ? 0 : -4 + (8 * i) / (n - 1) }));
    }
    return out;
  },
};
