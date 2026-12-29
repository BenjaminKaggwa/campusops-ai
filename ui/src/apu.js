// A campus modelled on the architects' published photos of APU: a central spine, blocks set across it,
// two fabric-roofed courtyards, residence slabs at the back and a curved canopy over the entrance.
// Devices, rooms and faults are invented.
import { THREE, V, rng, inst, canvasTex, mergeGeometries } from "./core.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const BOX = new THREE.BoxGeometry(1, 1, 1),
  TH = 6.1,
  RH = 9.2;
const T = (n, x, z, w, d, r = 0, o = {}) => ({ n, x, z, w, d, r, f: 8, H: TH, ...o }),
  R = (x, z, w, r = 0, o = {}) => ({ n: "", x, z, w, d: 2.7, r, f: 14, H: RH, res: 1, ...o });
const sites = [
  T("Labs", -8.7, 7.6, 10, 4.5, 0, { fault: 1 }),
  T("", -8.7, 1.6, 10, 4.3),
  T("", -8.4, -7.4, 9.4, 4.1),
  T("Help desk", 9.2, 7.4, 8.8, 4.5, 0.1, { desk: 1 }),
  T("", 9.4, 1.4, 9, 4.2, 0.1),
  T("", 8.9, -7, 8, 4.1, 0.1),
  R(-8.6, -12, 11),
  R(-7.4, -16.4, 10.6),
  R(8.8, -12, 8.6, 0.06, { n: "Residences" }),
  R(9.6, -16.2, 6.6, 0.06, { H: 8.4, f: 13 }),
  { n: "Main entrance", x: 0.4, z: 14.4, w: 0, d: 0, f: 1, H: 7.3, ghost: 1 },
  { n: "Spine", x: 0.3, z: 3.4, w: 0, d: 0, f: 1, H: 7, ghost: 1 },
  { n: "Courtyard", x: -8.6, z: -2.9, w: 0, d: 0, f: 1, H: 5.6, ghost: 1 },
];
const inPod = (x, z) => x > -15.2 && x < 15.2 && z > -18.3 && z < 11.2;
const lamps = [];
for (let i = -18; i <= 18; i += 4.5) {
  lamps.push([-16.1, i], [16.1, i]);
  if (Math.abs(i) > 6) lamps.push([i, 13.4]);
}
export const APU = {
  name: "apu",
  sites,
  roads: [
    [17.7, 0, 1.7, 34],
    [-17.7, 0, 1.7, 34],
    [0, 18.8, 34, 1.7],
    [0, -19.6, 34, 0.7],
  ],
  L: [-8.7, 7.6],
  D: [9.2, 7.4],
  lamps,
  free: (x, z) => !(inPod(x, z) || Math.abs(Math.abs(x) - 17.7) < 1.7 || z > 17.2 || z < -18.6 || (Math.abs(x - 0.4) < 8 && z > 10)),
  nodes: [
    [-8.7, 7.6],
    [-8.7, 1.6],
    [-8.4, -7.4],
    [9.2, 7.4],
    [9.4, 1.4],
    [8.9, -7],
    [0.3, -14],
  ],
  rooms: [
    ["Library", 0.3, -0.6, 2.4],
    ["Food court", 8.8, -2.8, 1.2],
    ["Courtyard", -8.6, -2.9, 1.2],
    ["Lecture theatres", -3.6, 11, 2],
  ],
  holo: [
    ["Labs", "#ffd0c0"],
    ["Main entrance", "#dff6ff"],
    ["Spine", "#dff6ff"],
    ["Residences", "#dff6ff"],
    ["Help desk", "#dff6ff"],
  ],
};

const canopyShape = (k = 0) => {
  const s = new THREE.Shape(); // x, -z ; k insets the outline
  s.moveTo(-3.1 + k, 15.4);
  s.lineTo(-3.1 + k, 2);
  s.bezierCurveTo(-3.2 + k, -4, -4.6 + k, -7, -7.4 + k, -9.6);
  s.bezierCurveTo(-8.8 + k, -11.2, -8 + k, -12.6 + k, -6 + k, -13);
  s.bezierCurveTo(-2.4, -14.2 + k, 1.6, -16.4 + k, 4.6, -16.6 + k);
  s.bezierCurveTo(8 - k, -16.8 + k, 9.6 - k, -14.6, 8.4 - k, -11.6);
  s.bezierCurveTo(6.6 - k, -7, 3.9 - k, -4, 3.7 - k, 2);
  s.lineTo(3.7 - k, 15.4);
  s.closePath();
  return s;
};
const floorShape = (z0, z1, a, b, amp, ph) => {
  const s = new THREE.Shape(),
    N = 28;
  for (let i = 0; i <= N; i++) {
    const z = z0 + ((z1 - z0) * i) / N,
      x = a + amp * Math.sin((i / N) * 7 + ph);
    i ? s.lineTo(x, -z) : s.moveTo(x, -z);
  }
  for (let i = N; i >= 0; i--) {
    const z = z0 + ((z1 - z0) * i) / N;
    s.lineTo(b - amp * Math.sin((i / N) * 6 + ph * 1.7), -z);
  }
  s.closePath();
  return s;
};
const flat = (shape, h, y, bevel) => {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: h,
    curveSegments: 24,
    bevelEnabled: !!bevel,
    bevelThickness: bevel ? bevel[0] : 0,
    bevelSize: bevel ? bevel[1] : 0,
    bevelSegments: 6,
  });
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
};
// a shallow fabric vault, quilted
const vault = (w, d, rise, nx, nz) => {
  const g = new THREE.PlaneGeometry(w, d, nx * 8, nz * 8),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + 0.5,
      v = p.getY(i) / d + 0.5;
    p.setZ(
      i,
      rise * Math.sin(Math.PI * v) * (0.55 + 0.45 * Math.sin(Math.PI * u)) + 0.16 * Math.abs(Math.sin(Math.PI * u * nx)) * Math.abs(Math.sin(Math.PI * v * nz)),
    );
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
};
export const apuCanopy = () => [flat(canopyShape(0.7), 0.12, 6.75, [0.3, 0.7]), vault(9.4, 4.8, 1.2, 8, 4).translate(-8.7, 4.9, -2.9)];
export const apuLines = () => {
  const P = [],
    loop = (s, y) => {
      const q = s.getPoints(18);
      q.forEach((a, i) => {
        const b = q[(i + 1) % q.length];
        P.push(a.x, y, -a.y, b.x, y, -b.y);
      });
    };
  loop(canopyShape(0), 6.8);
  loop(canopyShape(0), 7.05);
  loop(canopyShape(1.6), 7.2);
  [
    [-6.7, 11.2],
    [-5.4, 9.2],
    [-4.4, 12.6],
    [-1.4, 13.6],
    [1.9, 14.6],
    [5, 14.9],
    [7.4, 13],
    [6.2, 10],
  ].forEach(([x, z]) => P.push(x, 0, z, x, 6.7, z));
  for (let f = 1; f < 5; f++) loop(floorShape(9.4, 13 - (f % 2) * 0.4, -3.6, 4.3, 0.3, f), 1.36 + f * 0.86);
  for (let i = 0; i < 8; i++) P.push(-3, 0.1 + i * 0.17, 15.6 - i * 0.5, 5, 0.1 + i * 0.17, 15.6 - i * 0.5);
  return P;
};

export function apuGround(night, L, span = 40) {
  return canvasTex(2048, 2048, (c, W) => {
    const S = W / span,
      P = (v) => (v + span / 2) * S,
      r = rng(8),
      rect = (x0, z0, x1, z1) => c.fillRect(P(x0), P(z0), (x1 - x0) * S, (z1 - z0) * S);
    c.fillStyle = night ? "#0d130f" : "#86965f";
    c.fillRect(0, 0, W, W);
    for (let i = 0; i < 24000; i++) {
      const l = r();
      c.fillStyle = night ? `rgba(190,220,180,${l * 0.035})` : l > 0.5 ? "rgba(56,80,34,.12)" : "rgba(208,212,156,.1)";
      c.fillRect(r() * W, r() * W, 2 + r() * 4, 2 + r() * 4);
    }
    c.fillStyle = night ? "#1c2126" : "#c9c6be";
    rect(-15.6, -18.6, 15.6, 11.6);
    c.beginPath();
    c.ellipse(P(0.6), P(12), 9.4 * S, 5.2 * S, 0, 0, 7);
    c.fill();
    c.fillStyle = night ? "#2a2f35" : "#b9b5ab";
    [
      [-18.8, -30, -16.6, 30],
      [16.6, -30, 18.8, 30],
      [-30, 17.7, 30, 19.9],
    ].forEach((q) => rect(...q));
    c.fillStyle = night ? "#12151a" : "#55585b";
    [
      [-18.55, -30, -16.85, 30],
      [16.85, -30, 18.55, 30],
      [-30, 17.95, 30, 19.65],
    ].forEach((q) => rect(...q));
    c.setLineDash([S * 0.7, S * 0.7]);
    c.lineWidth = 3;
    c.strokeStyle = night ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.85)";
    [
      [-17.7, -30, -17.7, 30],
      [17.7, -30, 17.7, 30],
      [-30, 18.8, 30, 18.8],
    ].forEach(([a, b, d, e]) => {
      c.beginPath();
      c.moveTo(P(a), P(b));
      c.lineTo(P(d), P(e));
      c.stroke();
    });
    c.setLineDash([]);
    c.fillStyle = night ? "#0c2b33" : "#4f8f98";
    c.beginPath();
    c.ellipse(P(-5.4), P(14.6), 1.9 * S, 0.8 * S, 0.25, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(P(7.6), P(14.4), 1.6 * S, 0.7 * S, -0.3, 0, 7);
    c.fill();
    if (night) {
      c.globalCompositeOperation = "lighter";
      const pool = (x, z, R, a) => {
        const g = c.createRadialGradient(P(x), P(z), 0, P(x), P(z), S * R);
        g.addColorStop(0, `rgba(255,186,112,${a})`);
        g.addColorStop(0.4, `rgba(255,170,96,${a * 0.4})`);
        g.addColorStop(1, "rgba(255,150,70,0)");
        c.fillStyle = g;
        c.fillRect(P(x) - S * R, P(z) - S * R, S * R * 2, S * R * 2);
      };
      L.forEach(([x, z]) => pool(x, z, 2.7, 0.5));
      pool(0.6, 13.4, 8, 0.5);
    }
  });
}
function rooms(cols, rows, lit, seed, res) {
  const r = rng(seed),
    W = 48,
    H = 40;
  return canvasTex(cols * W, rows * H, (c) => {
    c.fillStyle = "#010203";
    c.fillRect(0, 0, cols * W, rows * H);
    for (let y = 0; y < rows; y++) {
      const on = r() < lit + 0.2;
      for (let x = 0; x < cols; x++) {
        if (r() > (on ? lit + 0.3 : lit * 0.55)) continue;
        const b = 0.4 + r() * 0.6,
          t = r(),
          col = res ? (t < 0.75 ? "255,205,145" : "235,240,255") : t < 0.3 ? "255,226,186" : t < 0.75 ? "205,244,238" : "150,226,226",
          X = x * W,
          Y = y * H;
        const g = c.createLinearGradient(0, Y, 0, Y + H);
        g.addColorStop(0, `rgba(${col},${b})`);
        g.addColorStop(0.4, `rgba(${col},${b * 0.6})`);
        g.addColorStop(1, `rgba(${col},${b * 0.26})`);
        c.fillStyle = g;
        c.fillRect(X, Y, W, H);
        c.fillStyle = `rgba(255,255,255,${b * 0.75})`;
        c.fillRect(X + 6, Y + 6, W * 0.34, 2);
        c.fillRect(X + W * 0.55, Y + 6, W * 0.34, 2);
        c.fillStyle = "rgba(8,10,12,.6)";
        for (let k = 0; k < 3; k++) {
          const w = 4 + r() * 9,
            h = 5 + r() * 12;
          c.fillRect(X + r() * (W - w), Y + H - h, w, h);
        }
      }
    }
  });
}
export function apuCampus(st) {
  const g = new THREE.Group(),
    out = { group: g, sites: {} },
    day = st.frame === 0xe9ebee,
    col = day ? 0xf0f1f1 : 0xb4bcc3,
    std = (color, roughness = 0.6, metalness = 0.05, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
  const conc = std(day ? 0xcfcac1 : 0x9b9a96, 0.8),
    white = std(col, 0.62),
    metal = std(day ? 0x8d959b : 0x59636b, 0.42, 0.55),
    roofG = std(day ? 0x9aa0a4 : 0x4b545c, 0.55, 0.4),
    teal = std(day ? 0x2e8fa0 : 0x2b7f8f, 0.5, 0.1, day ? {} : { emissive: 0x0f5b68, emissiveIntensity: 0.8 }),
    fab = new THREE.MeshPhysicalMaterial({
      color: 0xf6f4ee,
      roughness: 0.5,
      side: THREE.DoubleSide,
      emissive: day ? 0 : 0xffe0b4,
      emissiveIntensity: day ? 0 : 0.3,
    });
  const add = (m, sh = true) => {
    m.castShadow = m.receiveShadow = sh;
    g.add(m);
    return m;
  };
  sites
    .filter((s) => !s.ghost)
    .forEach((s, k) => {
      const b = new THREE.Group(),
        H = s.H,
        fh = H / s.f,
        bay = s.res ? 0.78 : 1.55,
        cx = Math.max(2, Math.round(s.w / bay)),
        cz = Math.max(1, Math.round(s.d / bay));
      b.position.set(s.x, 0, s.z);
      b.rotation.y = s.r || 0;
      const mats = [
          [cz, 1],
          [cx, 2],
        ].map(
          ([c, q]) =>
            new THREE.MeshStandardMaterial({
              color: day ? 0x2c5a5f : 0x0d2023,
              metalness: 0.75,
              roughness: 0.1,
              emissive: 0xffffff,
              emissiveMap: rooms(c, s.f, st.lit * (s.res ? 1 : 0.95), 51 + k * 13 + q, s.res),
              emissiveIntensity: st.glow * (s.res ? 0.85 : 1),
              envMapIntensity: st.env,
            }),
        ),
        frame = white.clone(),
        rfm = s.fault ? roofG.clone() : roofG,
        rim = std(day ? 0xe4e6e7 : 0x949ca3, 0.5, 0.3);
      const core = new THREE.Mesh(BOX, [mats[0], mats[0], roofG, roofG, mats[1], mats[1]]);
      core.scale.set(s.w, H, s.d);
      core.position.y = H / 2;
      core.castShadow = core.receiveShadow = true;
      b.add(core);
      const F = [],
        band = fh * (s.res ? 0.36 : 0.4),
        pw = s.res ? 0.2 : 0.36;
      for (let f = 1; f <= s.f; f++) {
        if (!s.res && (f === 1 || f === s.f)) {
          if (f === 1) F.push([0, fh, 0, s.w + 0.16, 0.12, s.d + 0.16]);
          continue;
        }
        F.push([0, f * fh, 0, s.w + (s.res ? 0.1 : 0.2), band, s.d + (s.res ? 0.34 : 0.2)]);
      }
      const y0 = s.res ? 0 : fh * 0.2,
        hh = (s.res ? H : H - fh * 0.75) - y0;
      for (let i = 0; i <= cx; i++)
        for (const q of [-1, 1]) F.push([-s.w / 2 + (i * s.w) / cx, y0 + hh / 2, q * (s.d / 2 + 0.06), i % cx ? pw : pw * 1.5, hh, 0.16]);
      for (let i = 0; i <= cz; i++)
        for (const q of [-1, 1]) F.push([q * (s.w / 2 + 0.06), y0 + hh / 2, -s.d / 2 + (i * s.d) / cz, 0.16, hh, i % cz ? pw : pw * 1.5]);
      b.add(inst(BOX, frame, F));
      if (s.res) {
        const e = s.x < 0 ? 1 : -1;
        b.add(
          inst(BOX, teal, [
            [e * (s.w / 2 + 0.3), H / 2 + 0.1, 0, 0.16, H, s.d * 0.5],
            [e * (s.w / 2 + 0.3), H / 2 + 0.1, s.d * 0.42, 0.5, H, 0.12],
          ]),
        );
        const rf = new THREE.Mesh(BOX, roofG);
        rf.scale.set(s.w + 0.7, 0.16, s.d + 0.9);
        rf.position.y = H + 0.42;
        rf.rotation.x = 0.07;
        rf.castShadow = true;
        b.add(rf);
        b.add(inst(BOX, conc, [[-e * (s.w / 2 + 0.12), H / 2 + 0.2, 0, 0.5, H + 0.5, s.d + 0.2]]));
        const bal = [];
        for (let f = 1; f < s.f; f++)
          bal.push([0, f * fh + 0.22, s.d / 2 + 0.3, s.w - 0.6, 0.03, 0.03], [0, f * fh + 0.22, -s.d / 2 - 0.3, s.w - 0.6, 0.03, 0.03]);
        b.add(inst(BOX, metal, bal, false));
      } else {
        const y = H + 0.16,
          w = s.w + 1.7,
          d = s.d + 1.7,
          E = [];
        [
          [0, 1],
          [0, -1],
        ].forEach(([, q]) => {
          E.push([0, y, q * (d / 2 - 0.42), w, 0.2, 0.85], [q * (w / 2 - 0.42), y, 0, 0.85, 0.2, d - 1.6]);
        });
        b.add(inst(BOX, rim, E));
        const rf = new THREE.Mesh(BOX, rfm);
        rf.scale.set(w - 1.6, 0.14, d - 1.6);
        rf.position.y = y + 0.02;
        rf.castShadow = true;
        b.add(rf);
        const pl = [],
          rr = rng(k + 3);
        for (let i = 0; i < 7; i++) pl.push([(rr() - 0.5) * (s.w - 2), y + 0.22, (rr() - 0.5) * (s.d - 1.4), 0.4 + rr() * 0.7, 0.26, 0.35 + rr() * 0.5]);
        b.add(inst(BOX, metal, pl));
      }
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w + 0.4, H + 0.1, s.d + 0.4)),
        new THREE.LineBasicMaterial({ transparent: true, opacity: 0 }),
      );
      edge.position.y = H / 2;
      b.add(edge);
      const lamp = new THREE.PointLight(0xffffff, 0, 24, 1.6);
      lamp.position.set(0, 0.8, s.d / 2 + 2);
      if (s.fault || s.desk) b.add(lamp);
      if (s.n) out.sites[s.n] = { s, b, mats, frame, base: frame.color.clone(), hotRoof: [rfm, rim], edge, lamp, H };
      g.add(b);
    });
  // stair towers in strong colours, as on the real building
  [
    [-14.1, 1.6, 0xe07b2c],
    [-13.5, -7.4, 0xc23a5a],
    [14.3, 1.9, 0xd9a21f],
  ].forEach(([x, z, c]) => {
    const e = std(c, 0.6, 0, day ? {} : { emissive: c, emissiveIntensity: 0.22 });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.5, TH - 0.3, 3), e)).position.set(x, TH / 2, z);
    const st2 = [];
    for (let f = 0; f < 8; f++) st2.push([x + (x < 0 ? -0.4 : 0.4), 0.5 + f * 0.72, z + (f % 2 ? 0.5 : -0.5), 0.5, 0.07, 1.7]);
    g.add(inst(BOX, conc, st2));
  });
  // podium: two open parking levels, with the level-three deck on top
  const deck = [];
  [0.62, 1.36].forEach((y, i) => {
    deck.push([-9, y, -3.2, 12.6, 0.14, 28.6], [9.4, y, -3.2, 11.6, 0.14, 28.6]);
  });
  g.add(inst(BOX, conc, deck));
  const pc = [];
  for (let z = -16.5; z <= 10.5; z += 1.9) pc.push([-15, 0.68, z, 0.22, 1.36, 0.22], [15, 0.68, z, 0.22, 1.36, 0.22]);
  g.add(inst(BOX, conc, pc));
  const tl = [];
  for (let z = -16; z <= 10; z += 1.3) tl.push([-14.6, 0.55, z, 0.06, 0.04, 0.7], [14.8, 0.55, z, 0.06, 0.04, 0.7]);
  if (!day) g.add(inst(BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.7, 1.4) }), tl, false));
  // the spine: seven open levels with waving balconies and round columns
  const glassW = new THREE.MeshPhysicalMaterial({
    color: day ? 0x9fd6d6 : 0x0f3a3f,
    roughness: 0.06,
    metalness: 0.3,
    transparent: true,
    opacity: 0.55,
    emissive: day ? 0 : 0x8fe6de,
    emissiveIntensity: 0.55,
    envMapIntensity: st.env,
    side: THREE.DoubleSide,
  });
  for (let f = 0; f < 6; f++) {
    const y = 1.36 + f * 0.86,
      z1 = f < 1 ? 11.2 : 12.4 - Math.abs(f - 3) * 0.5;
    add(new THREE.Mesh(flat(floorShape(-14.6, z1, f ? -3 : -3.4, f ? 3.5 : 3.8, 0.34, f * 1.3), 0.13, y), white));
    if (f && f < 5) {
      const pod = new THREE.Shape(),
        w = 3.4 - (f % 2) * 0.5;
      pod.moveTo(-w, -9.4);
      pod.bezierCurveTo(-w - 0.7, -11.4, -w + 0.6, -12.8, -0.4, -13 + (f % 2) * 0.4);
      pod.bezierCurveTo(2.2, -13.6, 4.4, -13.2, 4.5, -11.4);
      pod.lineTo(4.1, -9.4);
      pod.closePath();
      add(new THREE.Mesh(flat(pod, 0.14, y), white));
      const gl = new THREE.Mesh(flat(pod, 0.72, y + 0.14), glassW);
      gl.scale.set(0.94, 1, 0.97);
      g.add(gl);
    }
  }
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 20),
    cs = [];
  [
    [-6.7, 11.2],
    [-5.4, 9.2],
    [-4.4, 12.6],
    [-1.4, 13.6],
    [1.9, 14.6],
    [5, 14.9],
    [7.4, 13],
    [6.2, 10],
    [4.6, 7.6],
  ].forEach(([x, z]) => cs.push([x, 3.35, z, 0.24, 6.7, 0.24]));
  for (let z = -13; z <= 8; z += 3) cs.push([-2.6, 3.35, z, 0.15, 6.7, 0.15], [3.1, 3.35, z, 0.15, 6.7, 0.15]);
  g.add(inst(cyl, conc, cs));
  add(new THREE.Mesh(flat(canopyShape(0.7), 0.12, 6.75, [0.3, 0.7]), metal));
  add(new THREE.Mesh(flat(canopyShape(1.6), 0.04, 7.17), std(day ? 0xd9dcde : 0x78828a, 0.5, 0.4)));
  const seam = [];
  for (let z = -14; z <= 11; z += 1.4) seam.push([0.3, 7.23, z, 5 + Math.max(0, z - 4) * 0.9, 0.03, 0.05]);
  g.add(inst(BOX, metal, seam, false));
  if (!day) {
    const dl = [];
    const rr = rng(9);
    for (let i = 0; i < 26; i++) dl.push([-5.6 + rr() * 12, 6.42, 6.6 + rr() * 7.4, 0.13, 0.04, 0.13]);
    g.add(inst(BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.4) }), dl, false));
    const pl = new THREE.PointLight(0xffd9a6, 42, 18, 1.5);
    pl.position.set(0.6, 5, 15);
    g.add(pl);
  }
  // entrance stair, courtyard roofs, coloured lecture theatres, garden terraces
  const sr = [];
  for (let i = 0; i < 12; i++) sr.push([1, 0.06 + i * 0.113, 15.7 - i * 0.33, 8.4 - i * 0.2, 0.12, 0.5]);
  g.add(inst(BOX, conc, sr));
  const v1 = add(new THREE.Mesh(vault(9.4, 4.8, 1.2, 8, 4), fab));
  v1.position.set(-8.7, 4.9, -2.9);
  const v2 = add(new THREE.Mesh(vault(6.6, 3.8, 1, 5, 3), fab));
  v2.position.set(8.2, 4.7, -2.8);
  v2.rotation.y = 0.1;
  const vp = [];
  [-13.2, -8.7, -4.2].forEach((x) => vp.push([x, 3, -5.2, 0.12, 3.9, 0.12], [x, 3, -0.6, 0.12, 3.9, 0.12]));
  [5.1, 11.3].forEach((x) => vp.push([x, 3, -4.5, 0.12, 3.6, 0.12], [x, 3, -1, 0.12, 3.6, 0.12]));
  g.add(inst(cyl, conc, vp));
  if (!day)
    [
      [-8.7, -2.9],
      [8.2, -2.8],
    ].forEach(([x, z]) => {
      const p = new THREE.PointLight(0xffcf96, 40, 10, 1.5);
      p.position.set(x, 3.4, z);
      g.add(p);
    });
  [
    [-3.7, 3, 0xd8483a],
    [4.2, 4.6, 0xe08a2a],
    [-3.6, -8.6, 0x2f8fa3],
    [4.1, -8, 0xb83a72],
  ].forEach(([x, z, c]) => {
    add(new THREE.Mesh(new RoundedBoxGeometry(2, 1.5, 2.3, 5, 0.4), std(c, 0.55, 0, day ? {} : { emissive: c, emissiveIntensity: 0.35 }))).position.set(
      x,
      3.7,
      z,
    );
  });
  const red = new THREE.Color(1, 0.1, 0.05),
    grn = new THREE.Color(0.25, 1, 0.6),
    wht = new THREE.Color(1, 1, 1),
    tmp = new THREE.Color();
  out.set = (bad, ok, desk, k) => {
    const L = out.sites.Labs,
      a = Math.max(bad, ok),
      c = ok > bad ? grn : red,
      p = bad ? 0.72 + 0.28 * Math.sin(k * 5.5) : 1;
    L.mats.forEach((m) => {
      m.emissive.copy(tmp.copy(wht).lerp(c, a * 0.92));
      m.emissiveIntensity = st.glow * (1 + a * p * (st.hot ?? 1.1));
    });
    L.frame.emissive.copy(c).multiplyScalar(a * p * (st.frameHot ?? 0.16));
    L.frame.color.copy(L.base).lerp(tmp.copy(c).multiplyScalar(0.8), a * (0.7 + 0.25 * p));
    L.hotRoof.forEach((m, j) => m.emissive.copy(c).multiplyScalar(a * p * (j ? 0.9 : 0.3) * (day ? 0.7 : 1)));
    L.edge.material.color.copy(c);
    L.edge.material.opacity = a * p;
    L.lamp.color.copy(c);
    L.lamp.intensity = a * p * (st.lamp ?? 90);
    const D = out.sites["Help desk"];
    D.edge.material.color.set(0xffe2b8);
    D.edge.material.opacity = desk;
    D.lamp.color.set(0xffc98a);
    D.lamp.intensity = desk * (st.lamp ?? 90);
  };
  return out;
}
// level three opened up: the published public spaces, with invented classrooms
export function apuInside() {
  const g = new THREE.Group(),
    wall = new THREE.MeshStandardMaterial({ color: 0x6f8f8e, roughness: 0.5, metalness: 0.2, emissive: 0x1d6a62, emissiveIntensity: 0.7 }),
    rim = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.45, 1.25, 1.12) }),
    W = [],
    RM = [],
    h = 0.95,
    seg = (x0, z0, x1, z1, y = h) => {
      const l = Math.hypot(x1 - x0, z1 - z0),
        a = -Math.atan2(z1 - z0, x1 - x0);
      W.push([(x0 + x1) / 2, y / 2, (z0 + z1) / 2, l, y, 0.09, a]);
      RM.push([(x0 + x1) / 2, y + 0.02, (z0 + z1) / 2, l, 0.04, 0.1, a]);
    };
  const std = (c, e = 0.5) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, emissive: c, emissiveIntensity: e });
  sites
    .filter((s) => !s.ghost && !s.res)
    .forEach((s) => {
      const c = Math.cos(s.r || 0),
        n = Math.sin(s.r || 0),
        p = (x, z) => [s.x + x * c + z * n, s.z - x * n + z * c],
        a = s.w / 2,
        d = s.d / 2,
        L = (x0, z0, x1, z1) => seg(...p(x0, z0), ...p(x1, z1));
      L(-a, -d, a, -d);
      L(-a, d, a, d);
      L(-a, -d, -a, d);
      L(a, -d, a, -0.5);
      L(a, 0.5, a, d);
      L(-a, 0.42, a - 0.9, 0.42);
      L(-a, -0.42, a - 0.9, -0.42);
      for (let i = 1; i < 4; i++) {
        const x = -a + (i * s.w) / 4;
        L(x, 0.42, x, d);
        L(x, -d, x, -0.42);
      }
    });
  const TB = [];
  const r = rng(12);
  sites
    .filter((s) => !s.ghost && !s.res)
    .forEach((s) => {
      for (let i = 0; i < 4; i++)
        for (const q of [-1, 1])
          for (let u = 0; u < 3; u++)
            for (let v = 0; v < 2; v++)
              TB.push([s.x - s.w / 2 + ((i + 0.25 + u * 0.25) * s.w) / 4, 0.2, s.z + q * (s.d * 0.24 + v * 0.55 - 0.1), 0.34, 0.06, 0.2]);
    });
  g.add(inst(BOX, std(0xb9d6d0, 0.25), TB, false));
  g.add(inst(BOX, wall, W), inst(BOX, rim, RM, false));
  const lib = new THREE.Mesh(
    new RoundedBoxGeometry(3.4, 1.9, 4, 5, 0.5),
    new THREE.MeshPhysicalMaterial({
      color: 0xffe0b0,
      transparent: true,
      opacity: 0.34,
      roughness: 0.1,
      emissive: 0xffb868,
      emissiveIntensity: 0.7,
      depthWrite: false,
    }),
  );
  lib.position.set(0.3, 0.98, -0.6);
  g.add(lib);
  const sh = [];
  for (let i = 0; i < 7; i++) sh.push([-0.9 + i * 0.4, 0.5, -0.6, 0.12, 0.9, 2.6]);
  g.add(inst(BOX, std(0xb07a42, 0.5), sh, false));
  [
    [-3.9, 11, 0xe0483a],
    [4.9, 10.8, 0xe8952c],
    [-3.4, 4.6, 0xc23a78],
    [3.9, 4.4, 0x35a3b8],
    [-3.2, -5.4, 0xe0b22c],
    [3.7, -9.8, 0x7a63d8],
  ].forEach(([x, z, c]) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(1.9, 1.3, 1.9, 5, 0.42), std(c, 0.75));
    m.position.set(x, 0.7, z);
    g.add(m);
  });
  const ft = [],
    cy = new THREE.CylinderGeometry(1, 1, 1, 16);
  for (let i = 0; i < 26; i++) ft.push([5.4 + (i % 7) * 0.95 + (r() - 0.5) * 0.2, 0.3, -4 + Math.floor(i / 7) * 0.8 + (r() - 0.5) * 0.2, 0.22, 0.06, 0.22]);
  g.add(inst(cy, std(0xffc48a, 1), ft, false));
  const cw = [];
  for (let i = 0; i < 4; i++) cw.push([-8.6, 0.08 + i * 0.09, -4.9 + i * 0.3, 8 - i * 0.8, 0.1, 0.3]);
  g.add(inst(BOX, std(0x8fb8a8, 0.35), cw, false));
  const st = [];
  for (let i = 0; i < 9; i++) st.push([1, 0.75 - i * 0.08, 12.4 + i * 0.3, 6.6, 0.08, 0.3]);
  g.add(inst(BOX, std(0xbcc9c6, 0.3), st, false));
  return g;
}
