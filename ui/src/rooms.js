// Two interiors. Centre Point follows APU's published photo; Lab 3 and every device are invented.
import { THREE, V, rng, inst, canvasTex } from "./core.js";
import { route, cable, trays, accessPoint, wifi as apWifi, rack, meter, wallPort, doorKit } from "./gear.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const BOX = new THREE.BoxGeometry(1, 1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 28);
const std = (color, roughness = 0.6, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x }),
  glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
const noise = (c, W, H, n, a, seed = 5) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const l = r();
    c.fillStyle = l > 0.5 ? `rgba(255,255,255,${a * r()})` : `rgba(0,0,0,${a * r()})`;
    c.fillRect(r() * W, r() * H, 1 + r() * 3, 1 + r() * 3);
  }
};
const rep = (t, x, y) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
};
const tiles = (base, line, n = 4, jit = 10) =>
  canvasTex(1024, 1024, (c, W) => {
    const r = rng(3),
      s = W / n;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n * 2; x++) {
        const d = (r() - 0.5) * jit;
        c.fillStyle = `rgb(${base.map((v) => (v + d) | 0)})`;
        c.fillRect((x - (y % 2) * 0.5) * s, y * s, s, s);
        c.fillRect(((x - (y % 2) * 0.5) * s + W) % (W + s), y * s, s, s);
      }
    noise(c, W, W, 16000, 0.05);
    c.strokeStyle = line;
    c.lineWidth = 3;
    for (let y = 0; y <= n; y++) {
      c.beginPath();
      c.moveTo(0, y * s);
      c.lineTo(W, y * s);
      c.stroke();
      for (let x = 0; x <= n + 1; x++) {
        const X = (x - (y % 2) * 0.5) * s;
        c.beginPath();
        c.moveTo(X, y * s);
        c.lineTo(X, (y + 1) * s);
        c.stroke();
      }
    }
  });
const wood = (a, b, seed = 2) =>
  canvasTex(1024, 512, (c, W, H) => {
    const r = rng(seed);
    c.fillStyle = a;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) {
      const y = r() * H,
        h = 1 + r() * 4;
      c.strokeStyle = b;
      c.globalAlpha = 0.03 + r() * 0.07;
      c.lineWidth = h * 0.7;
      c.beginPath();
      for (let x = 0; x <= W; x += 32) c.lineTo(x, y + Math.sin(x * 0.003 + i * 0.05) * 7 + Math.sin(x * 0.008 + i * 0.3) * 1.5);
      c.stroke();
    }
    c.globalAlpha = 1;
    noise(c, W, H, 5000, 0.04);
  });
const concrete = (l) =>
  canvasTex(1024, 1024, (c, W, H) => {
    c.fillStyle = `rgb(${l},${l},${l - 4})`;
    c.fillRect(0, 0, W, H);
    const r = rng(8);
    for (let i = 0; i < 90; i++) {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 60 + r() * 170);
      c.save();
      c.translate(r() * W, r() * H);
      const d = r() > 0.5 ? "255,255,255" : "40,40,36";
      g.addColorStop(0, `rgba(${d},${0.03 + r() * 0.05})`);
      g.addColorStop(1, `rgba(${d},0)`);
      c.fillStyle = g;
      c.fillRect(-240, -240, 480, 480);
      c.restore();
    }
    noise(c, W, H, 9000, 0.07);
  });
const label = (t, w, h, fg, bg, px) =>
  canvasTex(w, h, (c) => {
    if (bg) {
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = fg;
    c.font = `600 ${px}px Manrope, Arial, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    t.split("\n").forEach((s, i, a) => c.fillText(s, w / 2, h / 2 + (i - (a.length - 1) / 2) * px * 1.25));
  });

export function backdrop(theme, img) {
  return canvasTex(2048, 1024, (c, W, H) => {
    const r = rng(17);
    if (theme === "orbit") {
      c.fillStyle = "#010205";
      c.fillRect(0, 0, W, H);
      for (let i = 0; i < 900; i++) {
        c.fillStyle = `rgba(255,255,255,${r() ** 3})`;
        c.fillRect(r() * W, r() * H, 1 + r() * 1.6, 1 + r() * 1.6);
      }
      const cx = W * 0.56,
        cy = H * 1.82,
        R = H * 1.32;
      c.save();
      c.shadowColor = "#69b4ff";
      c.shadowBlur = 130;
      c.fillStyle = "#7cc0ff";
      c.beginPath();
      c.arc(cx, cy, R, 0, 7);
      c.fill();
      c.restore();
      c.save();
      c.beginPath();
      c.arc(cx, cy, R - 3, 0, 7);
      c.clip();
      c.fillStyle = "#123a66";
      c.fillRect(0, 0, W, H);
      if (img) c.drawImage(img, img.width * 0.62, img.height * 0.22, img.width * 0.3, img.height * 0.32, 0, H * 0.46, W, H * 0.6);
      const g = c.createRadialGradient(cx, cy, R * 0.84, cx, cy, R);
      g.addColorStop(0, "rgba(120,190,255,0)");
      g.addColorStop(0.85, "rgba(130,196,255,.3)");
      g.addColorStop(1, "rgba(225,242,255,.95)");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      c.restore();
      return;
    }
    const g = c.createLinearGradient(0, 0, 0, H),
      S =
        theme === "night"
          ? [
              [0, "#081527"],
              [0.4, "#1d3c5c"],
              [0.56, "#7b6d74"],
              [0.64, "#d79a6c"],
              [0.7, "#4c5668"],
              [1, "#141f2d"],
            ]
          : [
              [0, "#021012"],
              [0.5, "#0a3a36"],
              [0.68, "#17695f"],
              [0.72, "#0a2b29"],
              [1, "#031210"],
            ];
    S.forEach((q) => g.addColorStop(...q));
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    for (let l = 0; l < 3; l++)
      for (let x = -20; x < W;) {
        const w = 26 + r() * 74,
          h = (0.1 + r() * (l ? 0.16 : 0.34)) * H * (l === 1 ? 1.1 : 1),
          y = H * (0.72 + l * 0.08) - h;
        c.fillStyle = theme === "night" ? ["#3d4a60", "#223147", "#121d2c"][l] : ["#0e4a44", "#08312e", "#041a19"][l];
        c.fillRect(x, y, w, H);
        for (let i = 0; i < (w * h) / 170; i++)
          if (r() < 0.5) {
            c.fillStyle =
              theme === "night" ? `rgba(255,${(200 + r() * 40) | 0},${(140 + r() * 70) | 0},${0.25 + r() * 0.7})` : `rgba(150,255,232,${0.15 + r() * 0.6})`;
            c.fillRect(x + 3 + (((r() * (w - 8)) / 7) | 0) * 7, y + 4 + (((r() * h) / 9) | 0) * 9, 3.6, 4.6);
          }
        x += w + r() * 14;
      }
  });
}
// ---------- devices ----------
function wifi(g, at, face) {
  const m = new THREE.Group();
  m.position.copy(at);
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.055, 0.34, 5, 0.025), std(0xf4f5f6, 0.35));
  body.castShadow = true;
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 10), new THREE.MeshBasicMaterial());
  led.position.set(0, -0.032, 0.1);
  m.add(body, led);
  const R = [0, 1, 2, 3].map(() => {
    const q = new THREE.Mesh(
      new THREE.RingGeometry(0.96, 1, 72),
      new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    q.rotation.x = -Math.PI / 2;
    m.add(q);
    return q;
  });
  g.add(m);
  return (ok, k) => {
    led.material.color.set(ok ? 0x4dffb0 : 0xff9a3c).multiplyScalar(3);
    R.forEach((q, i) => {
      const u = (k * (ok ? 0.42 : 0.22) + i / 4) % 1,
        s = 0.2 + u * (ok ? 3.4 : 1.05);
      q.scale.setScalar(s);
      q.position.y = -0.06 - u * (ok ? 1.2 : 0.3);
      q.material.color.set(ok ? 0x5ff0d0 : 0xff8a3c);
      q.material.opacity = (1 - u) * (ok ? 0.5 : 0.6 * (Math.sin(k * 11 + i * 3) > -0.2 ? 1 : 0.1));
    });
  };
}
function camera(g, at, yaw, pitch = 0.35) {
  const m = new THREE.Group();
  m.position.copy(at);
  m.rotation.order = "YXZ";
  const wh = std(0xeff1f2, 0.35),
    dk = std(0x0c0e11, 0.12, 0.3);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.2, 0.05), wh);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.18, 12), wh);
  arm.rotation.x = Math.PI / 2;
  arm.position.z = 0.1;
  const h = new THREE.Group();
  h.position.set(0, 0, 0.2);
  h.rotation.x = pitch;
  const bd = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.12, 0.3, 5, 0.045), wh),
    hood = new THREE.Mesh(new RoundedBoxGeometry(0.15, 0.02, 0.37, 3, 0.008), wh),
    ls = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.03, 28), dk),
    led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), new THREE.MeshBasicMaterial());
  bd.position.z = 0.1;
  hood.position.set(0, 0.072, 0.12);
  ls.rotation.x = Math.PI / 2;
  ls.position.z = 0.255;
  led.position.set(0.04, -0.04, 0.258);
  h.add(bd, hood, ls, led);
  m.add(b, arm, h);
  m.rotation.y = yaw;
  m.traverse((q) => {
    q.castShadow = true;
  });
  g.add(m);
  m.updateMatrixWorld(true);
  const cam = new THREE.PerspectiveCamera(72, 16 / 9, 0.1, 60);
  ls.getWorldPosition(cam.position);
  const d = V(0, 0, 1).applyQuaternion(h.getWorldQuaternion(new THREE.Quaternion()));
  cam.lookAt(cam.position.clone().add(d));
  cam.position.addScaledVector(d, 0.08);
  cam.updateMatrixWorld();
  return {
    cam,
    set: (ok, k) => {
      led.material.color.set(ok ? 0x4dffb0 : 0xff2a14).multiplyScalar(ok ? 3 : Math.sin(k * 6) > 0 ? 4 : 0.3);
      h.rotation.x = ok ? pitch : pitch + 0.32;
    },
  };
}
const deadFeed = () =>
  canvasTex(640, 360, (c, W, H) => {
    c.fillStyle = "#0a0d12";
    c.fillRect(0, 0, W, H);
    noise(c, W, H, 9000, 0.16);
    c.fillStyle = "#ff7a5c";
    c.font = "600 54px Manrope, Arial";
    c.textAlign = "center";
    c.fillText("No signal", W / 2, H / 2 + 6);
    c.fillStyle = "#8d99a6";
    c.font = "500 26px Manrope, Arial";
    c.fillText("Camera offline", W / 2, H / 2 + 52);
  });
function screen(g, w, h, at, ry) {
  const q = new THREE.Group();
  q.position.copy(at);
  q.rotation.y = ry;
  const b = new THREE.Mesh(new RoundedBoxGeometry(w + 0.05, h + 0.05, 0.05, 3, 0.012), std(0x0e1013, 0.35, 0.4)),
    dead = deadFeed(),
    m = new THREE.MeshBasicMaterial({ map: dead, color: 0xdddddd }),
    s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  s.position.z = 0.027;
  b.castShadow = true;
  q.add(b, s);
  g.add(q);
  return { m, dead };
}

const base = (scene, env, k) => {
  scene.environment = env;
  scene.environmentIntensity = k;
};
// ---------- Lab 3 ----------
export function lab({ scene, env, sky }) {
  base(scene, env, 0.42);
  const g = new THREE.Group();
  scene.add(g);
  const W = 6.4,
    D = 4.6,
    H = 3.15,
    wall = std(0xe9e7e2, 0.85),
    warm = std(0xc9a77c, 0.55, 0, { map: wood("#c8a57a", "#7d5a36") }),
    dk = std(0x23272c, 0.5, 0.3),
    steel = std(0xaab0b6, 0.32, 0.85),
    glass = new THREE.MeshPhysicalMaterial({
      color: 0xcfe6e4,
      roughness: 0.04,
      metalness: 0,
      transparent: true,
      opacity: 0.16,
      envMapIntensity: 2.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  const add = (m, x, y, z, sh = true) => {
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = sh;
      g.add(m);
      return m;
    },
    box = (w, h, d, m, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
  const fl = add(
    new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), std(0xffffff, 0.34, 0.05, { map: rep(tiles([96, 100, 104], "rgba(20,22,24,.55)", 4, 9), 3.2, 2.3) })),
    0,
    0,
    0,
  );
  fl.rotation.x = -Math.PI / 2;
  fl.castShadow = false;
  fl.name = "floor";
  const ce = add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(W * 2, D * 2),
      std(0xf2f2ef, 0.95, 0, {
        map: rep(
          canvasTex(512, 512, (c) => {
            c.fillStyle = "#efefec";
            c.fillRect(0, 0, 512, 512);
            noise(c, 512, 512, 6000, 0.1);
            c.strokeStyle = "#bfc1c0";
            c.lineWidth = 7;
            c.strokeRect(0, 0, 512, 512);
          }),
          21,
          15,
        ),
      }),
    ),
    0,
    H,
    0,
  );
  ce.rotation.x = Math.PI / 2;
  ce.castShadow = false;
  ce.material.emissive.set(0xfff6e8);
  ce.material.emissiveIntensity = 0.13;
  // left wall with the door opening at z 1.5..2.6
  const fw = std(0x3f4c56, 0.82, 0, { map: concrete(214) });
  box(0.14, H, 2.0, fw, -W, H / 2, 3.6);
  box(0.14, H, 6.1, fw, -W, H / 2, -1.55);
  box(0.14, H - 2.25, 1.1, fw, -W, (H + 2.25) / 2, 2.05);
  box(0.14, H, D * 2, std(0xdcd9d2, 0.85), W, H / 2, 0);
  box(W * 2, H, 0.14, wall, 0, H / 2, D);
  // corridor seen through the door
  const co = new THREE.Mesh(new THREE.PlaneGeometry(5, 4), std(0xc9c6be, 0.8, 0, { map: concrete(196), side: THREE.DoubleSide }));
  co.position.set(-8.6, 1.6, 2);
  co.rotation.y = Math.PI / 2;
  g.add(co);
  const cf = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5), std(0x8c8f92, 0.4));
  cf.rotation.x = -Math.PI / 2;
  cf.position.set(-7.5, 0.001, 2);
  g.add(cf);
  const cl = new THREE.PointLight(0xffe2b8, 7, 6, 1.6);
  cl.position.set(-7.5, 2.6, 2.2);
  g.add(cl);
  // window wall
  const wz = -D;
  box(W * 2, 0.85, 0.16, wall, 0, 0.425, wz);
  box(W * 2, 0.42, 0.16, wall, 0, H - 0.21, wz);
  for (let i = 0; i <= 6; i++) box(i % 6 ? 0.07 : 0.3, H, 0.14, i % 6 ? dk : wall, -W + (i * W * 2) / 6, H / 2, wz);
  box(W * 2, 0.05, 0.1, dk, 0, 1.95, wz);
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 1.9), glass);
  gp.position.set(0, 1.8, wz);
  g.add(gp);
  box(W * 2, 0.04, 0.3, std(0xf6f5f2, 0.4), 0, 0.87, wz + 0.16);
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(26, 13), new THREE.MeshBasicMaterial({ map: sky, color: 0xe6e6e6 }));
  bd.position.set(0, 1.4, -12);
  g.add(bd);
  // ceiling lights
  const pn = [];
  [-3.6, 0, 3.6].forEach((x) => [-2.2, 1.9].forEach((z) => pn.push([x, H - 0.012, z, 1.75, 0.02, 0.32])));
  const lamps = pn.map((q) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(q[3], q[4], q[5]), glow(3.1, 3, 2.75));
    m.position.set(q[0], q[1], q[2]);
    g.add(m);
    return { m, c: m.material.color.clone() };
  });
  g.add(
    inst(
      BOX,
      std(0xd9dbdc, 0.5),
      pn.map((q) => [q[0], H - 0.008, q[2], 1.83, 0.02, 0.4]),
      false,
    ),
  );
  pn.forEach((q, i) => {
    const l = new THREE.PointLight(0xfff4e2, 9.5, 9, 1.7);
    l.position.set(q[0], H - 0.4, q[2]);
    g.add(l);
    lamps[i].l = l;
  });
  const key = new THREE.DirectionalLight(0xfff3e2, 0.95);
  key.position.set(2.5, 9, 3.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 16 });
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  g.add(key);
  ce.castShadow = false;
  // workstations
  const T = [],
    legs = [],
    mon = [],
    bez = [],
    st = [],
    kb = [],
    ch = [],
    cb = [],
    pole = [],
    tw = [],
    scr = [],
    cr = [],
    cw = [];
  const rows = [-2.55, -0.35, 1.85];
  rows.forEach((z, ri) =>
    [-1, 1].forEach((sd) => {
      const X = sd < 0 ? -2.7 : 2.9;
      T.push([X, 0.735, z, 4.3, 0.035, 0.82]);
      legs.push([X - 2.05, 0.36, z, 0.05, 0.72, 0.7], [X + 2.05, 0.36, z, 0.05, 0.72, 0.7]);
      for (let i = -1; i <= 1; i++) {
        const x = X + i * 1.4,
          me = ri === 1 && sd > 0 && i === -1;
        bez.push([x, 1.16, z - 0.17, 0.66, 0.4, 0.028]);
        if (!me) scr.push([x, 1.165, z - 0.154, 0.63, 0.365]);
        st.push([x, 0.86, z - 0.2, 0.05, 0.26, 0.03]);
        kb.push([x, 0.765, z + 0.16, 0.43, 0.018, 0.14]);
        tw.push([x + 0.47, 0.43, z - 0.06, 0.17, 0.4, 0.4]);
        const a = ((ri * 7 + i * 3 + sd) % 5) * 0.09 - 0.18;
        ch.push([x + a * 0.5, 0.47, z + 0.72, 0.48, 0.07, 0.46, a]);
        cb.push([x + a * 0.5 + Math.sin(a) * 0.22, 0.82, z + 0.72 + Math.cos(a) * 0.23, 0.43, 0.4, 0.05, a]);
        cr.push([x + a * 0.5 + Math.sin(a) * 0.25, 0.62, z + 0.72 + Math.cos(a) * 0.25, 0.05, 0.3, 0.025, a]);
        for (let q = 0; q < 5; q++) {
          const an = q * 1.257 + a;
          cw.push([x + a * 0.5 + Math.sin(an) * 0.14, 0.07, z + 0.72 + Math.cos(an) * 0.14, 0.035, 0.03, 0.28, an]);
        }
        pole.push([x + a * 0.5, 0.24, z + 0.72, 0.025, 0.44, 0.025]);
      }
    }),
  );
  g.add(
    inst(BOX, warm, T),
    inst(BOX, dk, legs),
    inst(new RoundedBoxGeometry(1, 1, 1, 3, 0.03), dk, bez),
    inst(BOX, steel, st),
    inst(BOX, std(0x2b2f34, 0.6), kb),
    inst(new RoundedBoxGeometry(1, 1, 1, 2, 0.05), std(0x1c2025, 0.45, 0.3), tw),
    inst(new RoundedBoxGeometry(1, 1, 1, 4, 0.18), std(0x2f6f86, 0.8), ch),
    inst(new RoundedBoxGeometry(1, 1, 1, 4, 0.16), std(0x2f6f86, 0.8), cb),
    inst(CYL, steel, pole),
    inst(BOX, dk, cr),
    inst(BOX, dk, cw),
  );
  const ui = (seed) =>
    canvasTex(640, 370, (c, Wd, Hd) => {
      const r = rng(seed * 97 + 5);
      c.fillStyle = "#0f1722";
      c.fillRect(0, 0, Wd, Hd);
      c.fillStyle = "#182433";
      c.fillRect(0, 0, 130, Hd);
      c.fillRect(0, 0, Wd, 22);
      const P = ["#7fd1c4", "#e8b06a", "#8fb7f0", "#d98aa6", "#c7d2de"];
      for (let i = 0; i < 9; i++) {
        c.fillStyle = "rgba(190,206,224,.35)";
        c.fillRect(16, 42 + i * 32, 40 + r() * 60, 8);
      }
      for (let i = 0; i < 17; i++) {
        let x = 152 + ((r() * 3) | 0) * 22;
        for (let j = 0; j < 4; j++) {
          const w = 20 + r() * 86;
          c.fillStyle = P[(r() * 5) | 0];
          c.globalAlpha = 0.8;
          c.fillRect(x, 38 + i * 19, w, 7);
          x += w + 10;
          if (x > 540) break;
        }
      }
      c.globalAlpha = 1;
    });
  const uis = [ui(1), ui(2), ui(3)];
  scr.forEach((q, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(q[3], q[4]), new THREE.MeshBasicMaterial({ map: uis[i % 3], color: 0xf0f0f0 }));
    m.position.set(q[0], q[1], q[2]);
    g.add(m);
  });
  const px = 2.9 - 1.4,
    pz = -0.35,
    off = canvasTex(640, 370, (c, Wd, Hd) => {
      c.fillStyle = "#1b0d0c";
      c.fillRect(0, 0, Wd, Hd);
      c.fillStyle = "#ff7a5c";
      c.font = "600 58px Manrope, Arial";
      c.textAlign = "center";
      c.fillText("No connection", Wd / 2, 180);
      c.fillStyle = "#c79a90";
      c.font = "500 30px Manrope, Arial";
      c.fillText("pc-lab-3", Wd / 2, 232);
    }),
    pm = new THREE.MeshBasicMaterial({ map: off }),
    ps = new THREE.Mesh(new THREE.PlaneGeometry(0.63, 0.365), pm);
  ps.position.set(px, 1.165, pz - 0.154);
  g.add(ps);
  // whiteboard, network cabinet, plant
  const wb = new THREE.Mesh(new RoundedBoxGeometry(0.04, 1.2, 2.8, 2, 0.015), std(0xffffff, 0.2));
  add(wb, W - 0.1, 1.65, -1.2);
  const wt = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.05),
    new THREE.MeshBasicMaterial({
      map: canvasTex(1040, 420, (c) => {
        c.clearRect(0, 0, 1040, 420);
        c.strokeStyle = "#2b5fb0";
        c.fillStyle = "#2b5fb0";
        c.lineWidth = 5;
        c.font = "600 40px Manrope, Arial";
        [
          ["Report", 90],
          ["Intake", 300],
          ["Diagnosis", 530],
          ["Review", 770],
        ].forEach(([t, x], i) => {
          c.strokeRect(x - 70, 120, 176, 90);
          c.textAlign = "center";
          c.fillText(t, x + 18, 178);
          if (i < 3) {
            c.beginPath();
            c.moveTo(x + 108, 165);
            c.lineTo(x + 138, 165);
            c.stroke();
          }
        });
        c.fillStyle = "#c0392b";
        c.fillText("A person approves", 520, 310);
      }),
      transparent: true,
      color: 0xcccccc,
    }),
  );
  wt.position.set(W - 0.125, 1.65, -1.2);
  wt.rotation.y = -Math.PI / 2;
  g.add(wt);
  add(new THREE.Mesh(new RoundedBoxGeometry(0.8, 2, 0.75, 2, 0.02), std(0x15181c, 0.4, 0.5)), 5.7, 1, 3.95);
  const rl = [];
  for (let i = 0; i < 14; i++) for (let j = 0; j < 9; j++) rl.push([5.29, 0.3 + i * 0.12, 3.68 + j * 0.055, 0.012, 0.018, 0.018]);
  const rled = inst(BOX, glow(0.4, 2.4, 1.6), rl, false);
  g.add(rled);
  // door-lab-3
  const df = std(0x3a4046, 0.4, 0.6);
  box(0.2, 2.3, 0.07, df, -W, 1.15, 1.47);
  box(0.2, 2.3, 0.07, df, -W, 1.15, 2.63);
  box(0.2, 0.07, 1.23, df, -W, 2.28, 2.05);
  const hinge = new THREE.Group();
  hinge.position.set(-W, 0, 1.52);
  g.add(hinge);
  const leaf = new THREE.Mesh(new RoundedBoxGeometry(0.055, 2.2, 1.06, 2, 0.012), std(0xe6dccf, 0.5, 0, { map: wood("#b08a62", "#6d4726", 9) }));
  leaf.position.set(0, 1.11, 0.53);
  leaf.castShadow = true;
  const vis = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 0.2), std(0x8fb9bd, 0.08, 0.3));
  vis.position.set(0, 1.35, 0.82);
  const hd = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.03), steel);
  hd.position.set(0.03, 1.05, 0.98);
  hinge.add(leaf, vis, hd);
  const dk3 = doorKit(g, W, 1.2, 2.1);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), std(0xffffff, 0.5, 0, { map: label("Lab 3", 256, 128, "#ffffff", "#c8652f", 62) }));
  sg.position.set(-W + 0.075, 1.95, 0.8);
  sg.rotation.y = Math.PI / 2;
  g.add(sg);
  // network: rack, cable trays, and one real cable run per device
  const RX = -5.95,
    RZ = -3.25,
    rk = rack(g, RX, RZ),
    T0 = 2.78,
    TX = -6.12,
    up = (o = 0) => [rk.port.clone(), V(rk.port.x + 0.06, 1.79, rk.port.z), V(rk.port.x + 0.06, 2.0, RZ + 0.36), V(rk.port.x + 0.06 - o, T0, RZ + 0.36)];
  trays(g, [
    [-6.12, -4.3, -6.12, 3.7, T0 - 0.015],
    [-6.0, -2.89, 4.2, -2.89, T0 - 0.015],
  ]);
  const AX = 0.1,
    AZ = 0.5,
    L = (z, o) => [...up(o), V(TX + o, T0, -2.89 + o), V(TX + o, T0, z)],
    Rr = (x, o) => [...up(o), V(-5.4, T0, -2.89 + o), V(x, T0, -2.89 + o)],
    runs = {
      "door-lab-3": route([...L(1.2, 0.02), V(-6.31, T0, 1.2), V(-6.31, 1.35, 1.2)]),
      "cctv-lab-3": route([...L(-4.0, -0.03), V(-6.28, 2.74, -4.08)]),
      "wifi-lab-3": route([...Rr(AX + 0.12, 0.03), V(AX + 0.12, H - 0.02, -2.75), V(AX + 0.12, H - 0.02, AZ - 0.2)]),
      "pc-lab-3": route([...Rr(1.9, -0.03), V(1.9, H - 0.05, -2.7), V(1.9, H - 0.05, -0.72), V(1.9, 0.8, -0.72), V(1.62, 0.8, -0.6)]),
      "meter-lab-3": route([...L(-0.1, 0.06), V(-6.31, T0, -0.1), V(-6.31, 1.95, -0.1)]),
      "port-lab-3": route([...L(3.4, 0.045), V(-6.31, T0, 3.4), V(-6.31, 1.04, 3.4)]),
      "switch-lab-3": route([V(3.9, T0, -2.86), V(-5.4, T0, -2.86), V(rk.port.x + 0.06, T0, RZ + 0.3), V(rk.port.x + 0.06, 1.95, RZ + 0.3), rk.port.clone()]),
    };
  const cc3 = [0x2f7fd6, 0xe7b52c, 0xd8dde2, 0x2f7fd6, 0x35a86b, 0xe7b52c, 0x8a5bd0];
  Object.values(runs).forEach((c, i) => cable(g, c, cc3[i]));
  for (let i = 0; i < 6; i++) {
    cable(
      g,
      new THREE.LineCurve3(V(-5.9, T0 + (i % 2) * 0.015, -2.97 + i * 0.03), V(4.1, T0 + (i % 2) * 0.015, -2.97 + i * 0.03)),
      [0x2f7fd6, 0xd8dde2, 0x2b2f34][i % 3],
      0.008,
    );
    cable(
      g,
      new THREE.LineCurve3(V(-6.2 + i * 0.03, T0 + (i % 2) * 0.015, -4.2), V(-6.2 + i * 0.03, T0 + (i % 2) * 0.015, 3.6)),
      [0x2f7fd6, 0xd8dde2, 0x35a86b][i % 3],
      0.008,
    );
  }
  box(0.07, H - 0.75, 0.07, std(0xe6e7e6, 0.5), 1.9, 0.75 + (H - 0.75) / 2, -0.76);
  [
    [0.03, 1.72, 0.05, -6.31, 1.9, 3.4],
    [0.03, 0.82, 0.05, -6.31, 2.35, -0.1],
  ].forEach(([w, h, d, x, y, z]) => box(w, h, d, std(0xf3f3f1, 0.5), x, y, z));
  const rk0 = new THREE.PointLight(0xdfeaff, 1.1, 2.2, 1.7);
  rk0.position.set(-5.05, 1.95, -3.0);
  g.add(rk0);
  const ap2 = accessPoint(g, V(3.9, H - 0.07, -2.2));
  ap2.led.material.color.set(0x46b4ff).multiplyScalar(3.2);
  const wf = apWifi(g, V(AX, H - 0.07, AZ)),
    mt = meter(g, -W + 0.075, 1.55, -0.1),
    wp = wallPort(g, -W + 0.072, 0.95, 3.4);
  let open = 0.42;
  const cc = camera(g, V(-W + 0.1, 2.55, -D + 0.42), 0.92, 0.36),
    fd = screen(g, 1.3, 0.74, V(-W + 0.1, 1.72, -1.45), Math.PI / 2),
    VN = "The steps match the finding and don’t ask anyone to open mains equipment.";
  return {
    bounds: [-5.4, 5.4, -3.9, 4.1],
    start: { p: V(0.9, 1.66, 3.9), look: V(-5.6, 1.62, -0.75), from: V(5.0, 2.55, 4.1) },
    idle: [V(-2.6, 2.25, -1.2), V(-1.3, 2.42, -1.9), V(0.9, 2.25, -1.4)],
    ao: { radius: 0.5, distanceExponent: 1.3, thickness: 1, scale: 1, samples: 12 },
    bloom: [0.22, 0.5, 0.95],
    exposure: 0.84,
    scale: 0.17,
    feed: { cam: cc.cam, m: fd.m, dead: fd.dead, id: "cctv-lab-3" },
    light(v) {
      lamps.forEach((q, i) => {
        const a =
          v >= 1
            ? 1
            : (() => {
                const u = v * 1.9 - ((i / 2) | 0) * 0.28;
                return u < 0 ? 0.015 : u < 0.12 ? 0.8 : u < 0.2 ? 0.1 : u < 0.3 ? 0.9 : u < 0.36 ? 0.35 : 1;
              })();
        q.m.material.color.copy(q.c).multiplyScalar(a);
        q.l.intensity = 9.5 * a;
      });
      scene.environmentIntensity = 0.42 * (0.3 + 0.7 * Math.min(1, v));
      key.intensity = 0.95 * (0.12 + 0.88 * Math.min(1, v));
    },
    devices: [
      {
        id: "door-lab-3",
        name: "Door access",
        run: runs["door-lab-3"],
        brk: 0.93,
        at: V(-W + 0.12, 1.42, 1.25),
        r: 0.42,
        n: V(1, 0, 0),
        view: V(-3.95, 1.6, 2.0),
        up: 0.3,
        pin: V(-W + 0.14, 2.26, 2.0),
        report: "The lab 3 door won’t lock",
        tests: [
          ["Ping the controller", "No reply"],
          ["Power at the PoE splitter", "0 W"],
          ["Lock loop", "Open, so the door released"],
        ],
        finding: "No power: check the power supply",
        steps: ["Reseat the cable at the PoE splitter", "Test the lock with a card"],
        done: "The door shuts and the lock holds",
        note: VN,
        set: (ok, k, dt) => {
          open += ((ok ? 0 : 0.42) - open) * Math.min(1, dt * 2.4);
          hinge.rotation.y = -open * 1.35;
          dk3(ok, k);
        },
      },
      {
        id: "switch-lab-3",
        name: "Switch",
        run: runs["switch-lab-3"],
        brk: 0.985,
        at: V(RX + 0.36, 1.79, RZ),
        r: 0.36,
        n: V(1, 0, 0),
        view: V(-4.0, 1.74, -3.35),
        up: 0.12,
        pin: V(RX + 0.36, 1.3, RZ),
        pinDown: 1,
        report: "Half a row lost its network",
        tests: [
          ["Ping the switch", "Replies in 1 ms"],
          ["Port 18", "Err-disabled"],
          ["PoE in use", "112 of 370 W"],
        ],
        finding: "Port 18 shut itself down after an error",
        steps: ["Find what tripped port 18", "Re-enable the port and watch it"],
        done: "Port 18 is up again",
        note: VN,
        set: rk.set,
      },
      {
        id: "wifi-lab-3",
        name: "Access point",
        run: runs["wifi-lab-3"],
        brk: 0.99,
        at: V(AX, H - 0.1, AZ),
        r: 0.46,
        n: V(0, -0.5, 0.86),
        view: V(AX + 0.1, 1.6, 2.75),
        up: -0.2,
        pin: V(AX, H - 0.16, AZ),
        pinDown: 1,
        report: "The Wi-Fi is slow in lab 3",
        tests: [
          ["Signal", "−82 dBm"],
          ["Channel", "6, shared with 4 others"],
          ["Power over Ethernet", "12.9 W"],
        ],
        finding: "Weak signal: check for interference or move the access point",
        steps: ["Move it to a free 5 GHz channel", "Measure the signal again"],
        done: "Signal is −52 dBm on a clear channel",
        note: VN,
        set: wf,
      },
      {
        id: "cctv-lab-3",
        name: "Camera",
        run: runs["cctv-lab-3"],
        brk: 0.97,
        at: V(-W + 0.28, 2.53, -D + 0.6),
        r: 0.4,
        n: V(0.72, -0.1, 0.69),
        view: V(-4.1, 1.66, -1.5),
        up: -0.05,
        pin: V(-W + 0.28, 2.7, -D + 0.6),
        report: "The lab 3 camera is black",
        tests: [
          ["Ping the camera", "No reply"],
          ["Power over Ethernet", "6.2 W"],
          ["Link light", "Off"],
        ],
        finding: "Powered but offline: check the network cable or switch port",
        steps: ["Re-crimp the RJ45 plug to T568B", "Check the picture on the recorder"],
        done: "The picture is back on the wall screen",
        note: VN,
        set: cc.set,
      },
      {
        id: "meter-lab-3",
        name: "Smart meter",
        run: runs["meter-lab-3"],
        brk: 0.95,
        at: V(-W + 0.2, 1.55, -0.1),
        r: 0.5,
        n: V(1, 0, 0),
        view: V(-4.5, 1.62, 0.25),
        up: 0.28,
        pin: V(-W + 0.2, 1.96, -0.1),
        report: "Lab 3 power readings stopped",
        tests: [
          ["Display", "On"],
          ["Ping the meter", "No reply"],
          ["Last reading", "3 hours ago"],
        ],
        finding: "Powered but offline: check the network cable or switch port",
        steps: ["Check the data cable, not the mains side", "Confirm new readings arrive"],
        done: "Readings are arriving again",
        note: "The steps stay on the data cable. An electrician handles the mains side.",
        set: mt,
      },
      {
        id: "port-lab-3",
        name: "Wall port",
        run: runs["port-lab-3"],
        brk: 0.72,
        at: V(-W + 0.12, 0.84, 3.42),
        r: 0.36,
        n: V(1, 0.12, 0),
        view: V(-4.55, 1.4, 3.3),
        up: 0.42,
        pin: V(-W + 0.12, 1.05, 3.4),
        report: "This wall port is dead",
        tests: [
          ["Tone traced to", "Patch panel A, port 14"],
          ["Continuity", "Pair 3 is open"],
          ["Break is at", "31 m of 42 m"],
        ],
        finding: "Broken cable: pair 3 stops at 31 m",
        steps: ["Move the port to the spare cable", "Test all four pairs"],
        done: "All four pairs pass",
        note: VN,
        set: wp,
      },
      {
        id: "pc-lab-3",
        name: "Computer",
        run: runs["pc-lab-3"],
        brk: 0.99,
        at: V(px, 1.15, pz - 0.1),
        r: 0.42,
        n: V(0.1, 0.25, 1),
        view: V(1.7, 1.56, 1.4),
        up: 0.2,
        pin: V(px, 1.4, pz - 0.15),
        report: "This computer won’t connect",
        tests: [
          ["Link light", "On"],
          ["Ping the computer", "No reply"],
          ["Its address", "169.254.18.7, self-assigned"],
        ],
        finding: "No address from DHCP: check the port’s VLAN",
        steps: ["Put the port on the lab VLAN", "Renew the computer’s address"],
        done: "The computer has an address and is online",
        note: VN,
        set: (ok) => {
          const m = ok ? uis[1] : off;
          if (pm.map !== m) {
            pm.map = m;
            pm.needsUpdate = true;
          }
        },
      },
    ],
    tick() {},
  };
}
// ---------- Centre Point ----------
export function centre({ scene, env, sky, theme }) {
  base(scene, env, 0.5);
  const g = new THREE.Group();
  scene.add(g);
  const wh = std(0xe9e8e3, 0.72),
    conc = std(0xffffff, 0.82, 0, { map: concrete(178) }),
    dk = std(0x2b2f34, 0.5, 0.5),
    rail = std(0x3b4046, 0.45, 0.6),
    glassM = new THREE.MeshPhysicalMaterial({
      color: 0x86c9c6,
      roughness: 0.06,
      metalness: 0.1,
      transparent: true,
      opacity: 0.3,
      envMapIntensity: 2,
      emissive: 0x7fe0d6,
      emissiveIntensity: 0.12,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
  const add = (m, x, y, z, sh = true) => {
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = sh;
      g.add(m);
      return m;
    },
    box = (w, h, d, m, x, y, z) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z),
    r = rng(23),
    FHt = 4.1;
  const fl = add(
    new THREE.Mesh(new THREE.PlaneGeometry(44, 44), std(0xffffff, 0.26, 0.08, { map: rep(tiles([112, 108, 103], "rgba(24,22,20,.5)", 4, 8), 9, 9) })),
    0,
    0,
    0,
    true,
  );
  fl.rotation.x = -Math.PI / 2;
  fl.castShadow = false;
  fl.name = "floor";
  const pale = add(new THREE.Mesh(new THREE.PlaneGeometry(19, 30), std(0xb5afa3, 0.5, 0, { map: rep(concrete(206), 4, 6) })), -7.6, 0.006, -1);
  pale.rotation.x = -Math.PI / 2;
  pale.castShadow = false;
  // white frame at the back and on the left, three levels, with bright rooms behind
  const col = [],
    slab = [],
    back = [],
    rl = [],
    ro = [],
    lamp = [];
  const fr = (x0, z0, x1, z1, nx, nz) => {
    const L = Math.hypot(x1 - x0, z1 - z0),
      a = -Math.atan2(z1 - z0, x1 - x0),
      n = Math.round(L / 6);
    for (let i = 0; i <= n; i++) col.push([x0 + ((x1 - x0) * i) / n, 8, z0 + ((z1 - z0) * i) / n, 0.95, 16, 0.95, a]);
    const mx = (x0 + x1) / 2,
      mz = (z0 + z1) / 2;
    for (let f = 1; f <= 4; f++) {
      slab.push([mx - nx * 1.5, f * FHt, mz - nz * 1.5, L, 0.42, 3.9, a]);
      if (f < 4) {
        rl.push([mx + nx * 0.4, f * FHt + 1.25, mz + nz * 0.4, L, 0.05, 0.06, a]);
        for (let q = 0; q < L * 5; q++) {
          const u = (q + 0.5) / (L * 5);
          ro.push([x0 + (x1 - x0) * u + nx * 0.4, f * FHt + 0.72, z0 + (z1 - z0) * u + nz * 0.4, 0.014, 1.02, 0.014]);
        }
      }
      for (let i = 0; i < n * 2; i++) {
        const u = (i + 0.5) / (n * 2);
        lamp.push([x0 + (x1 - x0) * u - nx * 1.4, f * FHt - 0.24, z0 + (z1 - z0) * u - nz * 1.4, 1.1, 0.03, 0.1, a]);
      }
    }
    for (let f = 0; f < 4; f++) back.push([mx - nx * 3.4 - (nz ? 1.8 : 0), f * FHt + 2.05, mz - nz * 3.4 - (nx ? 1.8 : 0), L + 3.6, 3.7, 0.1, a]);
  };
  fr(-17, -15, 3, -15, 0, 1);
  fr(-17, 15, -17, -15, 1, 0);
  g.add(inst(BOX, wh, col), inst(BOX, wh, slab), inst(BOX, rail, rl), inst(BOX, rail, ro, false), inst(BOX, glow(2.6, 2.3, 1.8), lamp, false));
  const bt = canvasTex(1024, 256, (c, W, H) => {
    c.fillStyle = "#5b6b6c";
    c.fillRect(0, 0, W, H);
    const q = rng(41);
    for (let i = 0; i < 8; i++) {
      const gg = c.createLinearGradient(0, 0, 0, H);
      const t = q() < 0.5 ? "255,226,184" : "196,236,230";
      gg.addColorStop(0, `rgba(${t},.95)`);
      gg.addColorStop(1, `rgba(${t},.35)`);
      c.fillStyle = gg;
      c.fillRect(i * 128 + 5, 6, 118, H - 6);
      c.fillStyle = "rgba(30,40,44,.5)";
      for (let j = 0; j < 4; j++) c.fillRect(i * 128 + 10 + q() * 90, H - 40 - q() * 60, 8 + q() * 20, 100);
      c.fillStyle = "rgba(28,34,38,.9)";
      c.fillRect(i * 128, 0, 5, H);
      c.fillRect(i * 128, H * 0.36, 128, 3);
    }
  });
  g.add(inst(BOX, new THREE.MeshBasicMaterial({ map: bt, color: 0x8d8d8d }), back, false));
  // right side: round columns and curved balconies, as in the spine
  const cc = [];
  for (let i = 0; i < 6; i++) cc.push([12.4 + Math.sin(i * 0.9) * 0.7, 8, 13 - i * 5.4, 0.62, 16, 0.62]);
  g.add(inst(CYL, conc, cc));
  for (let f = 1; f <= 4; f++) {
    const s = new THREE.Shape(),
      P = [];
    for (let i = 0; i <= 40; i++) {
      const z = 16 - i * 0.85,
        x = 9.6 + Math.sin(i * 0.16 + f * 0.7) * 1.1;
      P.push([x, z]);
      i ? s.lineTo(x, -z) : s.moveTo(x, -z);
    }
    s.lineTo(22, 18);
    s.lineTo(22, -16);
    s.closePath();
    const m = add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.42, bevelEnabled: false }), conc), 0, f * FHt - 0.2, 0);
    m.rotation.x = -Math.PI / 2;
    if (f < 4) {
      const R2 = [],
        B2 = [];
      for (let i = 0; i < 40; i++) {
        const [a, b] = P[i],
          [c, d] = P[i + 1],
          L = Math.hypot(c - a, d - b),
          an = -Math.atan2(d - b, c - a);
        R2.push([(a + c) / 2 + 0.12, f * FHt + 1.3, (b + d) / 2, L, 0.05, 0.06, an]);
        for (let q = 0; q < 5; q++) B2.push([a + ((c - a) * q) / 5 + 0.12, f * FHt + 0.75, b + ((d - b) * q) / 5, 0.014, 1.06, 0.014]);
      }
      g.add(inst(BOX, rail, R2), inst(BOX, rail, B2, false));
    }
    const ll = [];
    for (let i = 0; i < 9; i++) ll.push([12.6, f * FHt - 0.23, 13 - i * 3.4, 0.12, 0.03, 1.2]);
    g.add(inst(BOX, glow(2.6, 2.3, 1.8), ll, false));
  }
  const gw = new THREE.Mesh(new THREE.PlaneGeometry(32, 16), glassM);
  gw.rotation.y = -Math.PI / 2;
  gw.position.set(15.6, 8, 0);
  g.add(gw);
  const gb = new THREE.Mesh(new THREE.PlaneGeometry(32, 16.4), new THREE.MeshBasicMaterial({ map: rep(bt.clone(), 1, 4), color: 0x6f7776 }));
  gb.rotation.y = -Math.PI / 2;
  gb.position.set(18, 8.2, 0);
  g.add(gb);
  // coral stair tower
  const cor = std(0xc8495c, 0.7),
    st = [];
  box(0.3, 15, 5, cor, 3.9, 7.5, -17.2);
  for (let f = 0; f < 3; f++)
    for (let i = 0; i < 12; i++) st.push([4.9, f * FHt + 0.2 + i * 0.34, -14.8 - i * 0.34 * (f % 2 ? -1 : 1) - (f % 2 ? 3.8 : 0), 1.7, 0.16, 0.36]);
  g.add(inst(BOX, conc, st));
  // fabric roof
  const rg = new THREE.PlaneGeometry(46, 40, 60, 48),
    rp = rg.attributes.position;
  for (let i = 0; i < rp.count; i++) {
    const u = rp.getX(i) / 46 + 0.5,
      v = rp.getY(i) / 40 + 0.5;
    rp.setZ(i, 2.8 * Math.sin(Math.PI * u) + 0.35 * Math.abs(Math.sin(v * Math.PI * 7)));
  }
  rg.computeVertexNormals();
  const rf = new THREE.Mesh(
    rg,
    std(0xf4f1e8, 0.8, 0, { side: THREE.DoubleSide, emissive: theme === "night" ? 0xffd9a8 : theme === "orbit" ? 0xbcd8ff : 0x9ff0dd, emissiveIntensity: 0.2 }),
  );
  rf.rotation.x = -Math.PI / 2;
  rf.position.set(0, 16.6, 0);
  g.add(rf);
  const tr = [];
  for (let i = 0; i <= 7; i++) tr.push([0, 16.4, -17 + i * 4.86, 46, 0.16, 0.16]);
  g.add(inst(BOX, std(0xd4d6d6, 0.4, 0.6), tr));
  const bd = new THREE.Mesh(new THREE.PlaneGeometry(70, 35), new THREE.MeshBasicMaterial({ map: sky, color: 0xdadada }));
  bd.position.set(6, 9, -34);
  g.add(bd);
  // lawn, hedge, planters
  const ls = new THREE.Shape();
  ls.moveTo(0, -4.4);
  ls.quadraticCurveTo(0.5, -4.3, 5, -0.6);
  ls.quadraticCurveTo(5.6, 0, 5, 0.6);
  ls.quadraticCurveTo(0.6, 4.4, 0, 4.4);
  ls.quadraticCurveTo(-0.6, 4.4, -5, 0.6);
  ls.quadraticCurveTo(-5.6, 0, -5, -0.6);
  ls.closePath();
  const gt = rep(
    canvasTex(512, 512, (c) => {
      c.fillStyle = "#4b8a2f";
      c.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 16000; i++) {
        const q = r();
        c.strokeStyle = `rgba(${(50 + q * 80) | 0},${(120 + q * 90) | 0},${(30 + q * 30) | 0},.55)`;
        const x = r() * 512,
          y = r() * 512;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (r() - 0.5) * 5, y - 3 - r() * 6);
        c.stroke();
      }
    }),
    0.5,
    0.5,
  );
  const lw = add(new THREE.Mesh(new THREE.ExtrudeGeometry(ls, { depth: 0.07, bevelEnabled: false }), std(0xffffff, 0.95, 0, { map: gt })), -4.6, 0.01, -1.6);
  lw.rotation.x = -Math.PI / 2;
  const sl = [],
    sc = { r: [], b: [], w: [] };
  [
    [-6.4, -2.4, "r"],
    [-3.2, -2.9, "r"],
    [-3.9, 0.2, "r"],
    [-5.9, 0.3, "w"],
  ].forEach(([x, z, c]) => {
    sc[c].push([x, 0.5, z, 0.52, 0.05, 0.52]);
    sl.push([x, 0.26, z, 0.06, 0.48, 0.06]);
    for (let q = 0; q < 4; q++) sc.b.push([x + Math.cos(q * 1.57 + 0.5) * 0.95, 0.26, z + Math.sin(q * 1.57 + 0.5) * 0.95, 0.19, 0.36, 0.19]);
  });
  g.add(inst(CYL, std(0xb92b2b, 0.4), sc.r), inst(CYL, std(0x7a4a2a, 0.6), sc.b), inst(CYL, std(0xe8dcc0, 0.5), sc.w), inst(CYL, dk, sl));
  const leaf = canvasTex(128, 128, (c) => {
      for (let i = 0; i < 120; i++) {
        const a = r() * 6.28,
          d = Math.sqrt(r()) * 54,
          l = (90 + r() * 120) | 0;
        c.fillStyle = `rgb(${(l * 0.55) | 0},${l},${(l * 0.36) | 0})`;
        c.beginPath();
        c.ellipse(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 5 + r() * 5, 2.6 + r() * 2, r() * 6, 0, 7);
        c.fill();
      }
    }),
    lm = std(0xbfe08a, 0.85, 0, { map: leaf, alphaTest: 0.4, side: THREE.DoubleSide }),
    hd = [],
    PG = new THREE.PlaneGeometry(1, 1),
    hm = new THREE.InstancedMesh(PG, lm, 1500),
    o = new THREE.Object3D();
  for (let i = 0; i < 1500; i++) {
    const a = 2.3 + r() * 1.75,
      R = 6.1 + (r() - 0.5) * 0.5;
    o.position.set(-4.6 + Math.cos(a) * R, 0.1 + r() * 1.05, -1.6 - Math.sin(a) * R * 0.82);
    o.rotation.set(r() * 6, r() * 6, r() * 6);
    o.scale.setScalar(0.22 + r() * 0.2);
    o.updateMatrix();
    hm.setMatrixAt(i, o.matrix);
  }
  hm.castShadow = hm.receiveShadow = true;
  g.add(hm);
  const pot = std(0xb4532a, 0.5),
    pg = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.34, 0],
        [0.56, 0.28],
        [0.62, 0.56],
        [0.5, 0.84],
        [0.44, 0.92],
        [0.5, 1],
        [0.44, 1],
        [0.4, 0.9],
      ].map(([a, b]) => new THREE.Vector2(a, b)),
      40,
    ),
    fg = new THREE.PlaneGeometry(0.1, 1.7, 2, 8),
    fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const v = fp.getY(i) / 1.7 + 0.5;
    fp.setX(i, fp.getX(i) * (1.1 - v * 0.8));
    fp.setZ(i, -v * v * 0.85);
    fp.setY(i, v * 1.6);
  }
  fg.computeVertexNormals();
  const pl = [
    [1.9, 4.6],
    [2.6, -8.2],
    [10.6, 13.2],
    [-12, 6],
  ];
  pl.forEach(([x, z]) => {
    const p = add(new THREE.Mesh(pg, pot), x, 0, z);
    p.scale.setScalar(1.05);
  });
  const fm = new THREE.InstancedMesh(fg, std(0x4f8c36, 0.7, 0, { side: THREE.DoubleSide }), pl.length * 54);
  pl.forEach(([x, z], k) => {
    for (let i = 0; i < 54; i++) {
      o.position.set(x, 0.95 + r() * 0.3, z);
      o.rotation.set(-0.2 - r() * 0.55, r() * 6.28, 0, "YXZ");
      o.scale.setScalar(0.75 + r() * 0.45);
      o.updateMatrix();
      fm.setMatrixAt(k * 54 + i, o.matrix);
    }
  });
  fm.castShadow = true;
  g.add(fm);
  // tables and chairs in the colours of the photo
  const tops = [],
    tleg = [],
    seat = { lime: [], navy: [], yellow: [], red: [] },
    bk = { lime: [], navy: [], yellow: [], red: [] },
    cl = [],
    set = (x, z, a, c1, c2) => {
      const p = (u, v) => [x + u * Math.cos(a) + v * Math.sin(a), z - u * Math.sin(a) + v * Math.cos(a)],
        t = p(0, 0);
      tops.push([t[0], 0.74, t[1], 1.5, 0.045, 0.78, a]);
      tleg.push(
        [...p(-0.55, 0).flatMap((v, i) => (i ? [0.36, v] : [v])), 0.05, 0.72, 0.5, a],
        [...p(0.55, 0).flatMap((v, i) => (i ? [0.36, v] : [v])), 0.05, 0.72, 0.5, a],
      );
      [
        [-0.38, 0.66, 0],
        [0.38, 0.66, 0],
        [-0.38, -0.66, Math.PI],
        [0.38, -0.66, Math.PI],
      ].forEach(([u, v, ro2], i) => {
        const c = i % 2 ? c1 : c2,
          q = p(u, v),
          b = p(u, v + Math.cos(ro2) * 0.2);
        seat[c].push([q[0], 0.45, q[1], 0.42, 0.035, 0.4, a]);
        bk[c].push([b[0], 0.68, b[1], 0.4, 0.3, 0.035, a]);
        [
          [-0.17, -0.16],
          [0.17, -0.16],
          [-0.17, 0.16],
          [0.17, 0.16],
        ].forEach(([m, n]) => {
          const w = p(u + m, v + n);
          cl.push([w[0], 0.22, w[1], 0.013, 0.44, 0.013]);
        });
      });
    };
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) set(-14 + i * 2.5, -11.6 + j * 2.1 - (i > 1 ? 1 : 0), 0.12, "navy", i % 2 ? "yellow" : "red");
  [
    [3.4, 7.2],
    [5.1, 3.6],
    [6.2, -0.2],
    [5.6, -4],
  ].forEach(([x, z], i) => set(x, z, 0.9 - i * 0.2, "lime", "lime"));
  [
    [-13.4, 9.4],
    [-10.2, 10.6],
    [-7, 11],
  ].forEach(([x, z]) => set(x, z, -0.3, "yellow", "navy"));
  const RB = new RoundedBoxGeometry(1, 1, 1, 4, 0.22),
    pal = { lime: 0xa6cf1f, navy: 0x243a63, yellow: 0xf0c21c, red: 0xc42f2f };
  g.add(inst(BOX, std(0xffffff, 0.45, 0, { map: wood("#a9683a", "#5d3418", 12) }), tops), inst(BOX, dk, tleg), inst(CYL, rail, cl, false));
  Object.keys(pal).forEach((c) => {
    if (seat[c].length) g.add(inst(RB, std(pal[c], 0.42), seat[c]), inst(RB, std(pal[c], 0.42), bk[c]));
  });
  // strings of simple three-colour flags
  const C3 = [
      [0x1f8a4c, 0xffffff, 0xd33a2c],
      [0x1b4fa3, 0xf3c62a, 0xc6312b],
      [0xd33a2c, 0xffffff, 0x1b4fa3],
      [0x111111, 0xf3c62a, 0xc6312b],
      [0xf08a24, 0xffffff, 0x1f8a4c],
      [0x6ab7e8, 0xffffff, 0x6ab7e8],
    ],
    F = C3.map(() => [[], [], []]),
    hang = (a, b, sag, n) => {
      const yaw = -Math.atan2(b.z - a.z, b.x - a.x);
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n,
          p = a.clone().lerp(b, u);
        p.y -= sag * 4 * u * (1 - u);
        const q = F[(i * 5 + n) % 6],
          w = (a.distanceTo(b) / n) * 0.9;
        [0, 1, 2].forEach((s) =>
          q[s].push([p.x + (Math.cos(yaw) * (s - 1) * w) / 3, p.y - 0.42, p.z - (Math.sin(yaw) * (s - 1) * w) / 3, w / 3, 0.78, 0.012, yaw]),
        );
      }
    };
  [1, 2].forEach((f) => {
    for (let i = 0; i < 40; i += 8) {
      const z = (q) => 16 - q * 0.85,
        x = (q) => 9.5 + Math.sin(q * 0.16 + f * 0.7) * 1.1;
      hang(V(x(i), f * FHt + 1.25, z(i)), V(x(i + 8), f * FHt + 1.25, z(i + 8)), 0.1, 7);
    }
    hang(V(-16.4, f * FHt + 1.2, -14.4), V(3, f * FHt + 1.2, -14.4), 0.06, 18);
    hang(V(-16.4, f * FHt + 1.2, 13), V(-16.4, f * FHt + 1.2, -14), 0.06, 24);
  });
  F.forEach((q, i) => q.forEach((l, s) => l.length && g.add(inst(BOX, std(C3[i][s], 0.85), l))));
  // lights
  const key = new THREE.DirectionalLight(0xfff0dc, 1.5);
  key.position.set(9, 26, 12);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 2, far: 50 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 5;
  rf.castShadow = false;
  g.add(key, new THREE.HemisphereLight(0xdfeaf2, 0x8b8272, 0.55));
  [
    [-10, 3.4, -8],
    [6, 3.4, 4],
    [11, 3.4, -6],
    [-12, 3.4, 8],
  ].forEach(([x, y, z]) => {
    const l = new THREE.PointLight(0xffd6a0, 26, 13, 1.6);
    l.position.set(x, y, z);
    g.add(l);
  });
  // door-main: glass gates at the end of the walkway
  const dg = std(0x8fd0cc, 0.06, 0.1, { transparent: true, opacity: 0.34, depthWrite: false }),
    DX = 7.4,
    DZ = -13.4,
    gates = [];
  box(0.32, 3.4, 0.32, dk, DX - 2.3, 1.7, DZ);
  box(0.32, 3.4, 0.32, dk, DX + 2.3, 1.7, DZ);
  box(4.9, 0.4, 0.5, dk, DX, 3.5, DZ);
  const ds = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.32),
    new THREE.MeshBasicMaterial({ map: label("Main entrance", 832, 102, "#ffffff", "", 74), transparent: true }),
  );
  ds.position.set(DX, 3.5, DZ + 0.26);
  g.add(ds);
  [-1, 1].forEach((s) => {
    const p = add(new THREE.Mesh(new THREE.BoxGeometry(2.05, 3.2, 0.05), dg), DX + s * 1.05, 1.64, DZ);
    gates.push([p, s]);
    const f = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.07), rail);
    f.position.x = -s * 1.02;
    p.add(f);
  });
  const rdr = add(new THREE.Mesh(new RoundedBoxGeometry(0.26, 1.15, 0.2, 4, 0.06), dk), DX - 1.7, 0.57, DZ + 1),
    rle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.012, 10, 36), new THREE.MeshBasicMaterial());
  rle.position.set(DX - 1.7, 1.155, DZ + 1);
  rle.rotation.x = Math.PI / 2;
  g.add(rle);
  let op = 0;
  const wf = wifi(g, V(-6.4, 3.8, -8.6));
  box(0.03, 0.5, 0.03, rail, -6.4, 4.05, -8.6);
  box(3.2, 0.08, 0.16, rail, -6.4, 4.3, -8.6);
  [-1.5, 1.5].forEach((x) => box(0.03, 12, 0.03, rail, -6.4 + x, 10.3, -8.6));
  const cv = camera(g, V(2.4, 3.6, -14.45), 0.28, 0.42),
    fd = screen(g, 2.6, 1.46, V(-3, 2.55, -14.42), 0);
  return {
    bounds: [-14.5, 11, -11.8, 12.6],
    start: { p: V(8.4, 1.75, 11.4), look: V(-1.4, 3.1, -7) },
    idle: [V(-1.6, 3.5, 0.4), V(1, 4, -0.6), V(3.6, 3.5, 0.4)],
    ao: { radius: 0.9, distanceExponent: 1.3, thickness: 1.2, scale: 1, samples: 12 },
    bloom: [0.26, 0.55, 0.92],
    exposure: 0.86,
    scale: 0.3,
    feed: { cam: cv.cam, m: fd.m, dead: fd.dead, id: "cctv-lobby" },
    devices: [
      {
        id: "cctv-lobby",
        name: "Camera",
        at: V(2.5, 3.55, -14.1),
        r: 0.8,
        n: V(0.25, -0.12, 0.96),
        view: V(4.9, 1.75, -9.4),
        up: -0.1,
        pin: V(2.5, 3.85, -14.2),
        tests: [
          ["Ping the camera", "No reply"],
          ["Power over Ethernet", "6.4 W"],
          ["Link light", "Off"],
        ],
        report: "The lobby camera is black",
        finding: "Powered but offline: check the network cable or switch port",
        steps: ["Check the network cable is seated", "Check the light on the switch port"],
        done: "The camera feed is back on the big screen",
        set: cv.set,
      },
      {
        id: "wifi-cafe",
        name: "Access point",
        at: V(-6.4, 3.78, -8.6),
        r: 0.9,
        n: V(0.5, -0.25, 0.83),
        view: V(-3.6, 1.75, -4.4),
        up: -0.1,
        pin: V(-6.4, 3.68, -8.6),
        pinDown: 1,
        tests: [
          ["Signal", "−79 dBm"],
          ["Channel", "11, shared with 6 others"],
          ["Power over Ethernet", "13.1 W"],
        ],
        report: "The café Wi-Fi keeps dropping",
        finding: "Weak signal: check for interference or move the access point",
        steps: ["Look for anything causing interference", "Move the access point clear of the frame"],
        done: "Full signal across the food court",
        set: wf,
      },
      {
        id: "door-main",
        name: "Main door",
        at: V(DX - 0.2, 1.5, DZ + 0.2),
        r: 1.7,
        n: V(-0.1, 0.1, 1),
        view: V(6.8, 1.75, -7.6),
        up: 0.4,
        pin: V(DX, 3.8, DZ + 0.2),
        healthy: 1,
        tests: [
          ["Ping the controller", "Replies in 2 ms"],
          ["Power at the PoE splitter", "7.1 W"],
          ["Lock loop", "Holding"],
        ],
        report: "Is the main door working?",
        finding: "Device looks healthy",
        steps: ["No repair needed", "Test the door with a card"],
        done: "The door was fine all along",
        set: (ok, k, dt) => {
          op += ((ok ? 1 : 0) - op) * Math.min(1, dt * 1.8);
          gates.forEach(([p, s]) => {
            p.position.x = DX + s * (1.05 + op * 1.75);
          });
          rle.material.color.set(0x4dffb0).multiplyScalar(ok ? 3 : 1.6);
        },
      },
    ],
    tick() {},
  };
}
