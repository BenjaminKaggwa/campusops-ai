import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
export { THREE, mergeGeometries };

export const TIMES = [3.4, 3.2, 4.6, 3.2, 3.6, 4.6];
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
export const ease = (u) => {
  u = Math.max(0, Math.min(1, u));
  return u * u * (3 - 2 * u);
};
export const FH = 0.78;
// x, z, width, depth, floors
export let SITES = [
  { n: "Block B", x: -9, z: -7.5, w: 5.4, d: 4.4, f: 12 },
  { n: "Library", x: 0.5, z: -10, w: 8.4, d: 5, f: 5 },
  { n: "Café", x: 10.5, z: -8, w: 5, d: 4, f: 2 },
  { n: "Labs", x: -10.5, z: 4, w: 7, d: 5.2, f: 6, fault: 1 },
  { n: "Lobby", x: 0, z: 0, w: 5, d: 5, f: 17 },
  { n: "Help desk", x: 10.5, z: 4, w: 5.4, d: 4.4, f: 4, desk: 1 },
  { n: "Main gate", x: 0, z: 10.5, w: 7.5, d: 2.2, f: 2 },
];
export const topOf = (n, up = 0) => {
  const s = SITES.find((q) => q.n === n);
  return V(s.x, (s.H ?? s.f * FH) + 0.5 + up, s.z);
};

export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// one lit-office facade: every cell is a little room
function rooms(cols, rows, lit, seed, warm) {
  const r = rng(seed),
    W = 32,
    H = 40;
  return canvasTex(cols * W, rows * H, (c) => {
    c.fillStyle = "#010203";
    c.fillRect(0, 0, cols * W, rows * H);
    for (let y = 0; y < rows; y++) {
      const floorOn = r() < lit + 0.15;
      for (let x = 0; x < cols; x++) {
        if (r() > (floorOn ? lit + 0.22 : lit * 0.35)) continue;
        const X = x * W + 1.5,
          Y = y * H + 5,
          b = 0.35 + r() * 0.65,
          t = r();
        const col = t < warm ? [255, 196, 128] : t < 0.93 ? [255, 236, 208] : [190, 220, 255];
        const g = c.createLinearGradient(0, Y, 0, Y + H - 8);
        g.addColorStop(0, `rgba(${col},${b})`);
        g.addColorStop(0.3, `rgba(${col},${b * 0.62})`);
        g.addColorStop(1, `rgba(${col},${b * 0.28})`);
        c.fillStyle = g;
        c.fillRect(X, Y, W - 3, H - 8);
        c.fillStyle = `rgba(255,255,255,${b * 0.8})`;
        c.fillRect(X + 5, Y + 2, W - 14, 1.6);
        c.fillStyle = "rgba(8,8,12,.62)";
        const n = 1 + ((r() * 3) | 0);
        for (let k = 0; k < n; k++) {
          const w = 3 + r() * 8,
            h = 4 + r() * 13;
          c.fillRect(X + r() * (W - w - 4), Y + H - 8 - h, w, h);
        }
        if (r() < 0.28) {
          c.fillStyle = "rgba(10,8,8,.5)";
          c.fillRect(X, Y, W - 3, 5 + r() * 18);
        }
      }
    }
  });
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
export function inst(geo, mat, list, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, list.length),
    o = new THREE.Object3D();
  list.forEach((l, i) => {
    o.position.set(l[0], l[1], l[2]);
    o.scale.set(l[3], l[4], l[5]);
    o.rotation.set(0, l[6] || 0, 0);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  m.castShadow = m.receiveShadow = shadow;
  return m;
}
// style: { glass, frame, lit, warm, glow, rough }
export function campus(st) {
  const g = new THREE.Group(),
    out = { group: g, sites: {} };
  SITES.forEach((s, k) => {
    const b = new THREE.Group(),
      H = s.f * FH,
      cx = Math.round(s.w / 0.62),
      cz = Math.round(s.d / 0.62);
    b.position.set(s.x, 0, s.z);
    const mats = [
      [cz, 1],
      [cx, 2],
    ].map(([c, q]) => {
      const t = rooms(c, s.f, st.lit * (s.fault ? 0.8 : 1), 91 + k * 17 + q, st.warm);
      return new THREE.MeshStandardMaterial({
        color: st.glass,
        metalness: st.metal ?? 0.85,
        roughness: st.rough ?? 0.13,
        emissive: 0xffffff,
        emissiveMap: t,
        emissiveIntensity: st.glow,
        envMapIntensity: st.env ?? 1,
      });
    });
    const frame = new THREE.MeshStandardMaterial({ color: st.frame, roughness: 0.62, metalness: 0.1, emissive: 0x000000 });
    const roofM = new THREE.MeshStandardMaterial({ color: st.roof ?? st.frame, roughness: 0.85 });
    const core = new THREE.Mesh(BOX, [mats[0], mats[0], roofM, roofM, mats[1], mats[1]]);
    core.scale.set(s.w, H, s.d);
    core.position.y = H / 2 + 0.2;
    core.castShadow = core.receiveShadow = true;
    b.add(core);
    const L = [];
    for (let f = 0; f <= s.f; f++) L.push([0, f * FH + 0.2, 0, s.w + 0.22, f === s.f ? 0.16 : 0.085, s.d + 0.22]);
    for (let i = 0; i <= cx; i++)
      for (const q of [-1, 1]) L.push([-s.w / 2 + (i * s.w) / cx, H / 2 + 0.2, q * (s.d / 2 + 0.05), i % 3 ? 0.028 : 0.07, H, i % 3 ? 0.05 : 0.12]);
    for (let i = 0; i <= cz; i++)
      for (const q of [-1, 1]) L.push([q * (s.w / 2 + 0.05), H / 2 + 0.2, -s.d / 2 + (i * s.d) / cz, i % 3 ? 0.05 : 0.12, H, i % 3 ? 0.028 : 0.07]);
    // parapet and plinth
    [
      [0, 1],
      [0, -1],
    ].forEach(([, q]) => {
      L.push([0, H + 0.4, q * (s.d / 2 + 0.06), s.w + 0.24, 0.34, 0.1]);
      L.push([q * (s.w / 2 + 0.06), H + 0.4, 0, 0.1, 0.34, s.d + 0.24]);
    });
    L.push([0, 0.1, 0, s.w + 0.7, 0.2, s.d + 0.7]);
    b.add(inst(BOX, frame, L));
    // roof plant
    const r = rng(5 + k * 31),
      P = [],
      n = (4 + s.f / 2) | 0;
    for (let i = 0; i < n; i++)
      P.push([(r() - 0.5) * s.w * 0.7, H + 0.28 + 0.22, (r() - 0.5) * s.d * 0.7, 0.35 + r() * 0.9, 0.3 + r() * 0.45, 0.35 + r() * 0.7]);
    b.add(inst(BOX, new THREE.MeshStandardMaterial({ color: st.plant ?? 0x59626a, roughness: 0.5, metalness: 0.5 }), P));
    if (s.f > 10) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 2.6, 6), frame);
      mast.position.set(s.w * 0.2, H + 1.6, 0);
      b.add(mast);
    }
    // entrance canopy
    b.add(
      inst(BOX, frame, [
        [0, 0.95, s.d / 2 + 0.55, 1.9, 0.07, 1.1],
        [-0.85, 0.5, s.d / 2 + 1, 0.05, 0.9, 0.05],
        [0.85, 0.5, s.d / 2 + 1, 0.05, 0.9, 0.05],
      ]),
    );
    const edge = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(s.w + 0.3, H + 0.5, s.d + 0.3)),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }),
    );
    edge.position.y = H / 2 + 0.3;
    b.add(edge);
    const lamp = new THREE.PointLight(0xffffff, 0, 26, 1.6);
    lamp.position.set(0, 0.7, s.d / 2 + 2.2);
    if (s.fault || s.desk) b.add(lamp);
    out.sites[s.n] = { s, b, mats, frame, base: frame.color.clone(), edge, lamp, H };
    g.add(b);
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
    L.frame.color.copy(L.base).lerp(tmp.copy(c).multiplyScalar(0.8), a * (0.55 + 0.3 * p));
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
export function trees(list, tint, seed = 3) {
  const r = rng(seed),
    leaf = canvasTex(128, 128, (c) => {
      for (let i = 0; i < 90; i++) {
        const a = r() * 6.28,
          d = Math.sqrt(r()) * 52,
          s = 5 + r() * 7;
        c.save();
        c.translate(64 + Math.cos(a) * d, 64 + Math.sin(a) * d);
        c.rotate(r() * 6);
        const l = (120 + r() * 120) | 0;
        c.fillStyle = `rgb(${l * 0.72},${l},${l * 0.5})`;
        c.beginPath();
        c.ellipse(0, 0, s, s * 0.5, 0, 0, 7);
        c.fill();
        c.restore();
      }
    });
  const m = new THREE.MeshStandardMaterial({ map: leaf, color: tint, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 }),
    N = 34,
    geo = new THREE.PlaneGeometry(1, 1),
    mesh = new THREE.InstancedMesh(geo, m, list.length * N),
    o = new THREE.Object3D();
  let k = 0;
  list.forEach(([x, z, s]) => {
    for (let i = 0; i < N; i++) {
      const a = r() * 6.28,
        h = r(),
        q = Math.sin(Math.PI * (0.12 + h * 0.84)) * 0.62 * Math.sqrt(r());
      o.position.set(x + Math.cos(a) * q * s, s * (0.55 + h * 1.15), z + Math.sin(a) * q * s);
      o.rotation.set(r() * 6, r() * 6, r() * 6);
      o.scale.setScalar(s * (0.42 + r() * 0.3));
      o.updateMatrix();
      mesh.setMatrixAt(k++, o.matrix);
    }
  });
  mesh.castShadow = mesh.receiveShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  g.add(
    inst(
      new THREE.CylinderGeometry(0.04, 0.07, 1, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b3a2c, roughness: 1 }),
      list.map(([x, z, s]) => [x, s * 0.4, z, s, s * 0.8, s]),
    ),
  );
  return g;
}
export function treeSpots(n, seed, lim = 15.5) {
  const r = rng(seed),
    L = [];
  let guard = 0;
  while (L.length < n && guard++ < 6000) {
    const x = (r() - 0.5) * lim * 2,
      z = (r() - 0.5) * lim * 2;
    if (SITES.some((s) => Math.abs(x - s.x) < s.w / 2 + 1.2 && Math.abs(z - s.z) < s.d / 2 + 1.3)) continue;
    if (PLAN.free ? !PLAN.free(x, z) : Math.abs(x - 5) < 1.4 || Math.abs(x + 5.2) < 1.4 || Math.abs(z + 5) < 1.4 || Math.abs(z - 7.7) < 1.1) continue;
    if (L.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.15)) continue;
    L.push([x, z, 1 + r() * 0.75]);
  }
  return L;
}
export let ROADS = [
  [5, 0, 1.7, 34],
  [-5.2, 0, 1.7, 34],
  [0, -5, 34, 1.7],
  [0, 7.7, 34, 1.4],
];
export let PLAN = { name: "demo", L: [-10.5, 4], D: [10.5, 4] };
const DEMO = [SITES, ROADS, PLAN];
export function setPlan(p) {
  [SITES, ROADS, PLAN] = p ? [p.sites, p.roads, p] : DEMO;
}

export const glowTex = () =>
  canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.18, "rgba(255,255,255,.55)");
    g.addColorStop(0.5, "rgba(255,255,255,.12)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
const beamV =
  "varying vec2 vUv;varying vec3 vN;varying vec3 vE;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-p.xyz);gl_Position=projectionMatrix*p;}";
export function signal(curve, color, o = {}) {
  const u = { uHead: { value: 0 }, uC: { value: new THREE.Color(color) }, uT: { value: 0 }, uA: { value: 1 }, uGain: { value: o.gain ?? 1 } },
    add = o.solid ? THREE.NormalBlending : THREE.AdditiveBlending;
  const mk = (r, f) =>
    new THREE.Mesh(
      new THREE.TubeGeometry(curve, 120, r, 10),
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        blending: add,
        vertexShader: beamV,
        fragmentShader: `uniform float uHead,uT,uA,uGain;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vE;void main(){float x=clamp(vUv.x,0.,1.);if(x>uHead)discard;float t=exp(-(uHead-x)*7.);float fl=smoothstep(.75,1.,fract(x*9.-uT*1.3));float a=${f};gl_FragColor=vec4(uC*uGain*(1.+t*2.),a*uA);}`,
      }),
    );
  const core = mk(o.r ?? 0.055, ".3+.7*t+.45*fl"),
    halo = mk((o.r ?? 0.055) * 5, "pow(clamp(dot(normalize(vN),normalize(vE)),0.,1.),3.)*(.06+.4*t+.12*fl)");
  core.renderOrder = halo.renderOrder = 5;
  const g = new THREE.Group();
  g.add(core, halo);
  if (o.solid) halo.visible = false;
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: o.glow, color, transparent: true, depthWrite: false, blending: add }));
  head.scale.setScalar(o.size ?? 2.4);
  g.add(head);
  const light = new THREE.PointLight(color, 0, 22, 1.5);
  g.add(light);
  return {
    g,
    curve,
    set(headU, alpha, k, live) {
      g.visible = alpha > 0.01;
      u.uHead.value = headU;
      u.uA.value = alpha;
      u.uT.value = k;
      const p = curve.getPoint(Math.min(1, headU));
      head.position.copy(p);
      light.position.copy(p);
      head.visible = live && headU < 0.995;
      light.intensity = head.visible ? (o.light ?? 60) : 0;
    },
  };
}
export const arc = (a, b, lift, side) => {
  const m = a.clone().add(b).multiplyScalar(0.5);
  m.y += lift;
  if (side) m.add(side);
  return new THREE.QuadraticBezierCurve3(a, m, b);
};
export function cone(from, to, r, color, solid) {
  const h = from.distanceTo(to),
    geo = new THREE.CylinderGeometry(0.06, r, h, 48, 1, true),
    m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: { uA: { value: 0 }, uT: { value: 0 }, uC: { value: new THREE.Color(color) } },
      vertexShader: beamV,
      fragmentShader:
        "uniform float uA,uT;uniform vec3 uC;varying vec2 vUv;varying vec3 vN,vE;void main(){float f=pow(clamp(abs(dot(normalize(vN),normalize(vE))),0.,1.),1.8);float s=.75+.25*sin(vUv.y*60.+uT*9.);gl_FragColor=vec4(uC,f*uA*s*(.16+.5*vUv.y*vUv.y));}",
    });
  const c = new THREE.Mesh(geo, m);
  c.position.copy(from).add(to).multiplyScalar(0.5);
  c.quaternion.setFromUnitVectors(V(0, 1, 0), from.clone().sub(to).normalize());
  c.renderOrder = 4;
  return {
    mesh: c,
    set(a, k) {
      c.visible = a > 0.01;
      m.uniforms.uA.value = a;
      m.uniforms.uT.value = k;
    },
  };
}

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uV: { value: 0.5 }, uG: { value: 0.03 } },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
  fragmentShader:
    "uniform sampler2D tDiffuse;uniform float uT,uV,uG;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23))+uT)*43758.5);}void main(){vec2 d=vUv-.5;vec2 o=d*dot(d,d)*.006;vec4 c=vec4(texture2D(tDiffuse,vUv+o).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-o).b,1.);c.rgb*=1.-uV*smoothstep(.25,.85,length(d)*1.15);c.rgb+=(h(vUv*900.)-.5)*uG;gl_FragColor=c;}",
};

const live = new Set();
let turn = 0,
  looping = false;
function loop(now) {
  const L = [...live].filter((i) => i.seen);
  if (L.length) {
    const i = L[turn++ % L.length];
    i.frame(now);
  }
  if (live.size) requestAnimationFrame(loop);
  else looping = false;
}
export function mount(canvas, overlay, build, onStep, font) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(30, 1440 / 810, 0.1, 2000),
    pm = new THREE.PMREMGenerator(R);
  const ctx = { THREE, R, scene, cam, glow: glowTex(), room: (b = 0) => pm.fromScene(new RoomEnvironment(), b).texture, pm };
  const W = build(ctx);
  if (W.tone) R.toneMapping = W.tone;
  R.toneMappingExposure = W.exposure ?? 1;
  let q = Math.min(1.5, window.devicePixelRatio || 1);
  const rt = new THREE.WebGLRenderTarget(1440, 810, { type: THREE.HalfFloatType, samples: 4 }),
    comp = new EffectComposer(R, rt);
  comp.addPass(new RenderPass(scene, cam));
  if (W.ao) {
    const ao = new GTAOPass(scene, cam, 1440, 810);
    ao.updateGtaoMaterial(W.ao);
    ao.blendIntensity = W.aoMix ?? 1;
    comp.addPass(ao);
  }
  if (W.bloom) comp.addPass(new UnrealBloomPass(new THREE.Vector2(720, 405), ...W.bloom));
  comp.addPass(new OutputPass());
  const fin = new ShaderPass(FINAL);
  fin.uniforms.uV.value = W.vignette ?? 0.5;
  fin.uniforms.uG.value = W.grain ?? 0.03;
  comp.addPass(fin);
  const size = () => {
    R.setPixelRatio(q);
    R.setSize(1440, 810, false);
    comp.setPixelRatio(q);
    comp.setSize(1440, 810);
  };
  size();
  const sig = W.paths.map((p) => {
    if (!p) return null;
    const s = signal(p.curve, p.color, { glow: ctx.glow, ...p });
    scene.add(s.g);
    return s;
  });
  const mq = matchMedia("(prefers-reduced-motion: reduce)");
  let i = 0,
    t = 0,
    k = 0,
    last = 0,
    drag = null,
    az = 0,
    el = 0,
    slow = 0,
    dead = false,
    hot = false;
  const c2 = overlay.getContext("2d");
  const paint = () => {
    const fixed = i === 5 ? ease((t - 1.9) / 0.7) : 0,
      act = [0, 1, 2].map((j) => (i === j + 1 ? 1 : i === 0 && j === 0 ? ease((t - 1.7) / 0.5) : 0)),
      desk = i === 4 ? ease((t - 1.6) / 0.5) : i === 5 ? 1 - ease((t - 1) / 0.6) : 0;
    W.update({ i, t, k, act, desk, bad: 1 - fixed, ok: fixed, scan: i === 2 ? ease(t / 0.6) * (1 - ease((t - 3.9) / 0.6)) : 0 });
    sig.forEach((s, j) => {
      if (!s) return;
      const go = j === i,
        u = go ? ease(t / 2) : 1;
      s.set(u, j > i ? 0 : go ? 1 : (W.past ?? 0.3), k, go);
    });
    const a = W.az + az + (W.sway ?? 0.16) * Math.sin(k * 0.13),
      e = Math.max(0.06, Math.min(1.4, W.el + el + 0.02 * Math.sin(k * 0.17))),
      r = W.dist;
    cam.position.set(W.look.x + r * Math.sin(a) * Math.cos(e), W.look.y + r * Math.sin(e), W.look.z + r * Math.cos(a) * Math.cos(e));
    cam.lookAt(W.look);
    if (W.shift) cam.setViewOffset(1440, 810, W.shift[0], W.shift[1], 1440, 810);
    cam.updateMatrixWorld();
    fin.uniforms.uT.value = (k * 7) % 10;
    comp.render();
    c2.setTransform(2, 0, 0, 2, 0, 0);
    c2.clearRect(0, 0, 1440, 810);
    c2.lineJoin = "round";
    W.labels(i, act).forEach((l) => {
      const p = l.at.clone().project(cam),
        x = (p.x + 1) * 720,
        y = (1 - p.y) * 405,
        h = l.up ?? 26;
      if (l.bare) {
        c2.font = `600 21px ${font}, sans-serif`;
        c2.textAlign = "center";
        c2.fillStyle = l.color;
        c2.fillText(l.text, x, y);
        return;
      }
      if (p.z > 1) return;
      c2.globalAlpha = l.a ?? 1;
      c2.strokeStyle = l.line || l.color || "#fff";
      c2.lineWidth = 1.25;
      if (h) {
        c2.beginPath();
        c2.moveTo(x, y);
        c2.lineTo(x, y - h);
        c2.stroke();
        c2.beginPath();
        c2.arc(x, y, 2.5, 0, 7);
        c2.fillStyle = l.line || l.color || "#fff";
        c2.fill();
      }
      c2.font = `${l.big ? "600 21px" : "500 15px"} ${font}, sans-serif`;
      c2.textAlign = "center";
      if (l.halo) {
        c2.strokeStyle = l.halo;
        c2.lineWidth = 4;
        c2.strokeText(l.text, x, y - h - 7);
      }
      c2.fillStyle = l.color || "#fff";
      c2.fillText(l.text, x, y - h - 7);
    });
    c2.globalAlpha = 1;
  };
  const me = {
    seen: true,
    frame(now) {
      if (dead || mq.matches) return;
      if (!hot && last && now - last < 38) return;
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const d = Math.min(0.1, dt);
      t += d;
      k += d;
      if (t > TIMES[i]) {
        t = 0;
        i = (i + 1) % 6;
        onStep(i);
      }
      if (dt > 0.075) {
        if (++slow > 25 && q > 0.75) {
          q = Math.max(0.75, q - 0.25);
          size();
          slow = 0;
        }
      } else slow = Math.max(0, slow - 1);
      paint();
    },
  };
  const io = new IntersectionObserver((e) => {
    me.seen = e[0].isIntersecting;
    last = 0;
  });
  io.observe(canvas);
  const still = () => {
    if (mq.matches) {
      t = 2.6;
      paint();
    }
  };
  mq.addEventListener("change", still);
  const dn = (e) => {
      drag = [e.clientX, e.clientY];
      overlay.setPointerCapture?.(e.pointerId);
    },
    mv = (e) => {
      if (!drag) return;
      az -= (e.clientX - drag[0]) * 0.004;
      el = Math.max(-0.4, Math.min(0.8, el + (e.clientY - drag[1]) * 0.003));
      drag = [e.clientX, e.clientY];
      if (mq.matches) paint();
    },
    up = () => {
      drag = null;
    };
  const ov = () => {
      hot = true;
    },
    ou = () => {
      hot = false;
    };
  overlay.addEventListener("pointerenter", ov);
  overlay.addEventListener("pointerleave", ou);
  overlay.addEventListener("pointerdown", dn);
  overlay.addEventListener("pointermove", mv);
  overlay.addEventListener("pointerup", up);
  overlay.addEventListener("pointercancel", up);
  live.add(me);
  if (!looping) {
    looping = true;
    requestAnimationFrame(loop);
  }
  if (W.ready) W.ready.then(() => mq.matches && still());
  if (mq.matches) {
    i = 2;
    onStep(2);
    still();
  }
  return {
    go(n) {
      i = n;
      t = 0;
      onStep(n);
      still();
    },
    shot(n, tt, kk) {
      i = n;
      t = tt;
      k = kk ?? tt + n * 3;
      me.seen = false;
      onStep(n);
      paint();
    },
    ready: W.ready,
    dispose() {
      dead = true;
      live.delete(me);
      io.disconnect();
      mq.removeEventListener("change", still);
      R.dispose();
      R.forceContextLoss();
    },
  };
}
