import {
  THREE,
  mergeGeometries,
  V,
  rng,
  ease,
  FH,
  SITES,
  topOf,
  canvasTex,
  inst,
  campus,
  trees,
  treeSpots,
  ROADS,
  PLAN,
  setPlan,
  signal,
  arc,
  cone,
  mount,
} from "./core.js";
import { apuCampus, APU, apuGround, apuInside, apuCanopy, apuLines } from "./apu.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
const BOX = new THREE.BoxGeometry(1, 1, 1),
  std = (color, roughness = 0.5, metalness = 0, x = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...x });
const NAMES = ["Intake", "Diagnosis", "Reviewer"];
const siteLabels = (o) => SITES.filter((s) => s.n).map((s) => ({ at: topOf(s.n, s.f > 10 ? 2.2 : 0.3), text: s.n, up: 16, ...o }));

// ground drawing shared by the outdoor scenes: roads, markings, paving, lamp pools
function groundTex(night) {
  if (PLAN.name === "apu") return apuGround(night, lamps());
  return canvasTex(2048, 2048, (c, W) => {
    const S = W / 40,
      P = (v) => (v + 20) * S,
      r = rng(8);
    c.fillStyle = night ? "#0b0e12" : "#8b9a68";
    c.fillRect(0, 0, W, W);
    for (let i = 0; i < 26000; i++) {
      const l = r();
      c.fillStyle = night ? `rgba(255,255,255,${l * 0.03})` : l > 0.5 ? "rgba(60,84,38,.10)" : "rgba(210,214,160,.09)";
      c.fillRect(r() * W, r() * W, 2 + r() * 4, 2 + r() * 4);
    }
    SITES.forEach((s) => {
      c.fillStyle = night ? "#171b20" : "#cfcabf";
      c.fillRect(P(s.x - s.w / 2 - 1), P(s.z - s.d / 2 - 1), (s.w + 2) * S, (s.d + 2) * S);
      c.strokeStyle = night ? "rgba(255,255,255,.035)" : "rgba(90,84,70,.16)";
      c.lineWidth = 1;
      for (let i = 0; i <= (s.w + 2) * 2; i++) {
        const x = P(s.x - s.w / 2 - 1 + i / 2);
        c.beginPath();
        c.moveTo(x, P(s.z - s.d / 2 - 1));
        c.lineTo(x, P(s.z + s.d / 2 + 1));
        c.stroke();
      }
      for (let i = 0; i <= (s.d + 2) * 2; i++) {
        const y = P(s.z - s.d / 2 - 1 + i / 2);
        c.beginPath();
        c.moveTo(P(s.x - s.w / 2 - 1), y);
        c.lineTo(P(s.x + s.w / 2 + 1), y);
        c.stroke();
      }
    });
    ROADS.forEach(([x, z, w, d]) => {
      c.fillStyle = night ? "#2a2f35" : "#bdb8ac";
      const v = w < d,
        e = v ? [0.22, 3] : [3, 0.22];
      c.fillRect(P(x - w / 2 - e[0]), P(z - d / 2 - e[1]), (w + e[0] * 2) * S, (d + e[1] * 2) * S);
    });
    ROADS.forEach(([x, z, w, d]) => {
      c.fillStyle = night ? "#12151a" : "#55585b";
      const v = w < d,
        e = v ? [0, 3] : [3, 0];
      c.fillRect(P(x - w / 2 - e[0]), P(z - d / 2 - e[1]), (w + e[0] * 2) * S, (d + e[1] * 2) * S);
    });
    c.setLineDash([S * 0.7, S * 0.7]);
    c.strokeStyle = night ? "rgba(255,255,255,.4)" : "rgba(255,255,255,.85)";
    c.lineWidth = 3;
    ROADS.forEach(([x, z, w, d]) => {
      c.beginPath();
      if (w < d) {
        c.moveTo(P(x), 0);
        c.lineTo(P(x), W);
      } else {
        c.moveTo(0, P(z));
        c.lineTo(W, P(z));
      }
      c.stroke();
    });
    c.setLineDash([]);
    if (night) {
      c.globalCompositeOperation = "lighter";
      lamps().forEach(([x, z]) => {
        const g = c.createRadialGradient(P(x), P(z), 0, P(x), P(z), S * 2.6);
        g.addColorStop(0, "rgba(255,176,96,.5)");
        g.addColorStop(0.35, "rgba(255,160,80,.2)");
        g.addColorStop(1, "rgba(255,150,70,0)");
        c.fillStyle = g;
        c.fillRect(P(x) - S * 3, P(z) - S * 3, S * 6, S * 6);
      });
      SITES.forEach((s) => {
        const y = P(s.z + s.d / 2),
          g = c.createLinearGradient(0, y, 0, y + S * 1.8);
        g.addColorStop(0, "rgba(255,214,160,.4)");
        g.addColorStop(1, "rgba(255,214,160,0)");
        c.fillStyle = g;
        c.fillRect(P(s.x - s.w / 2), y, s.w * S, S * 1.8);
      });
    }
  });
}
function lamps() {
  if (PLAN.lamps) return PLAN.lamps;
  const L = [];
  for (let i = -15; i <= 15; i += 3.8) {
    L.push([6.25, i], [-6.4, i + 1.6], [i, -6.2], [i + 1.9, 8.75]);
  }
  return L.filter(([x, z]) => !SITES.some((s) => Math.abs(x - s.x) < s.w / 2 + 0.3 && Math.abs(z - s.z) < s.d / 2 + 0.3));
}
function lampPosts(lit) {
  const g = new THREE.Group(),
    L = lamps();
  g.add(
    inst(
      new THREE.CylinderGeometry(0.025, 0.04, 1, 6),
      std(0x4b5258, 0.5, 0.7),
      L.map(([x, z]) => [x, 0.8, z, 1, 1.6, 1]),
    ),
  );
  g.add(
    inst(
      BOX,
      std(lit ? 0xffd9a0 : 0xe8e8e4, 0.4, 0, { emissive: lit ? 0xffb566 : 0, emissiveIntensity: lit ? 7 : 0 }),
      L.map(([x, z]) => [x, 1.6, z, 0.3, 0.05, 0.12]),
      false,
    ),
  );
  return g;
}
function cars(night, max = 99) {
  const r = rng(31),
    N = 34,
    L = Array.from({ length: N }, () => {
      const q = ROADS[(r() * 4) | 0],
        v = q[2] < q[3],
        d = r() < 0.5 ? 1 : -1;
      return { q, v, d, o: r() * 40, s: 1.6 + r() * 1.5, c: r() };
    });
  const g = new THREE.Group(),
    body = new THREE.InstancedMesh(
      mergeGeometries([
        new RoundedBoxGeometry(0.32, 0.15, 0.74, 2, 0.05).translate(0, 0.13, 0),
        new RoundedBoxGeometry(0.27, 0.13, 0.38, 2, 0.05).translate(0, 0.25, -0.03),
      ]),
      std(0xffffff, 0.25, 0.5),
      N,
    ),
    hl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5.4, 4.4) }), N * 2),
    tl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 0.3, 0.15) }), N * 2);
  const pal = [0xd8dade, 0x22262b, 0x8b9197, 0x7a1f1f, 0x27405e, 0xf1efe9];
  L.forEach((l, i) => body.setColorAt(i, new THREE.Color(pal[(l.c * 6) | 0])));
  body.castShadow = true;
  g.add(body);
  if (night) g.add(hl, tl);
  [body, hl, tl].forEach((m) => {
    m.frustumCulled = false;
  });
  const o = new THREE.Object3D(),
    p = V(0, 0, 0);
  g.userData.tick = (k) => {
    L.forEach((l, i) => {
      const u = (((l.o + k * l.s) % 40) - 20) * l.d,
        e = (l.v ? l.q[2] : l.q[3]) * 0.24 * (l.v ? -l.d : l.d);
      o.position.set(l.v ? l.q[0] + e : u, 0, l.v ? u : l.q[1] + e);
      o.rotation.y = l.v ? (l.d > 0 ? 0 : Math.PI) : l.d > 0 ? Math.PI / 2 : -Math.PI / 2;
      o.scale.setScalar(Math.hypot(o.position.x, o.position.z) > max ? 0 : 1);
      o.updateMatrix();
      body.setMatrixAt(i, o.matrix);
      const M = o.matrix.clone();
      [-0.1, 0.1].forEach((x, j) => {
        hl.setMatrixAt(i * 2 + j, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0.14, 0.37)));
        tl.setMatrixAt(i * 2 + j, M.clone().multiply(new THREE.Matrix4().makeTranslation(x, 0.15, -0.37)));
      });
    });
    [body, hl, tl].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
  };
  g.userData.tick(0);
  return g;
}
function city(st) {
  // surrounding blocks, merged, windows scaled per block
  const r = rng(77),
    G = [],
    t = canvasTex(512, 512, (c) => {
      c.fillStyle = "#000";
      c.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
          if (r() > 0.3) continue;
          const a = r();
          c.fillStyle =
            a < 0.62 ? `rgba(255,190,120,${0.3 + r() * 0.7})` : a < 0.9 ? `rgba(255,232,205,${0.3 + r() * 0.7})` : `rgba(170,205,255,${0.3 + r() * 0.7})`;
          c.fillRect(x * 16 + 3, y * 16 + 4, 10, 8);
        }
    });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  for (let i = -26; i <= 26; i++)
    for (let j = -36; j <= 9; j++) {
      const x = i * 7.4 + (r() - 0.5) * 1.6,
        z = j * 7.4 + (r() - 0.5) * 1.6,
        d = Math.hypot(x, z);
      const nr = Math.max(Math.abs(x), Math.abs(z));
      if (nr < 21 || r() < 0.08) continue;
      if (PLAN.name === "apu" && nr < 62 && (nr < 25 || r() < 0.72)) continue;
      const tall = Math.max(0, 1 - Math.hypot(x + 30, z + 80) / 75),
        h = 1.4 + r() * 3.4 + tall * tall * 26 * r() + (r() < 0.05 ? 7 : 0),
        w = 3 + r() * 2.7,
        q = 3 + r() * 2.7;
      const lo = PLAN.name === "apu" && nr < 62,
        g0 = lo ? Math.min(h, 1.2 + r() * 1.6) : h,
        g = new THREE.BoxGeometry(w, g0, q);
      const uv = g.attributes.uv,
        ou = r(),
        ov = r();
      for (let n = 0; n < uv.count; n++) {
        const f = n >> 2;
        if (f === 2 || f === 3) uv.setXY(n, 0, 0);
        else uv.setXY(n, ou + (uv.getX(n) * Math.round((f < 2 ? q : w) * 4)) / 32, ov + (uv.getY(n) * Math.round(g0 * 3.4)) / 32);
      }
      g.translate(x, g0 / 2, z);
      G.push(g);
    }
  return new THREE.Mesh(mergeGeometries(G), std(st.color, 0.55, 0.35, { emissive: 0xffffff, emissiveMap: t, emissiveIntensity: st.glow }));
}
function sky(stops) {
  const t = canvasTex(8, 512, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 512);
    stops.forEach(([o, k]) => g.addColorStop(o, k));
    c.fillStyle = g;
    c.fillRect(0, 0, 8, 512);
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 32), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  m.renderOrder = -10;
  return m;
}

export function drone() {
  const g = new THREE.Group(),
    dark = std(0x1a1e23, 0.35, 0.6),
    pale = std(0xe9ecee, 0.32, 0.25),
    eye = new THREE.MeshBasicMaterial({ color: 0xffffff }),
    led = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const add = (geo, m, x = 0, y = 0, z = 0, f) => {
    const q = new THREE.Mesh(geo, m);
    q.position.set(x, y, z);
    if (f) f(q);
    q.castShadow = true;
    g.add(q);
    return q;
  };
  add(new RoundedBoxGeometry(1.15, 0.34, 1.7, 5, 0.16), pale);
  add(new RoundedBoxGeometry(0.8, 0.2, 1.2, 4, 0.09), dark, 0, 0.2, -0.05);
  add(new THREE.SphereGeometry(0.2, 24, 16), dark, 0, -0.24, 0.55);
  add(new THREE.SphereGeometry(0.1, 16, 12), eye, 0, -0.27, 0.7);
  const rot = [];
  [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ].forEach(([x, z]) => {
    add(new THREE.CapsuleGeometry(0.075, 1.15, 6, 12), pale, x * 0.85, 0.06, z * 0.95, (q) => {
      q.rotation.set(Math.PI / 2, 0, 0);
      q.rotation.order = "YXZ";
      q.rotation.y = Math.atan2(x * 0.8, z * 0.75);
    });
    add(new THREE.CylinderGeometry(0.13, 0.15, 0.3, 20), dark, x * 1.3, 0.14, z * 1.4);
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(0.82, 40),
      new THREE.MeshBasicMaterial({ color: 0xdfe7ee, transparent: true, opacity: 0.13, side: THREE.DoubleSide, depthWrite: false }),
    );
    d.rotation.x = -Math.PI / 2;
    d.position.set(x * 1.3, 0.32, z * 1.4);
    g.add(d);
    const b = add(new RoundedBoxGeometry(1.5, 0.015, 0.1, 1, 0.005), dark, x * 1.3, 0.32, z * 1.4);
    rot.push(b);
    add(new THREE.SphereGeometry(0.06, 10, 8), led, x * 1.3, -0.02, z * 1.4);
  });
  add(new THREE.TorusGeometry(0.42, 0.028, 10, 48), eye, 0, 0.315, -0.05, (q) => {
    q.rotation.x = Math.PI / 2;
  });
  const L = new THREE.PointLight(0xffffff, 0, 20, 1.6);
  L.position.y = -1;
  g.add(L);
  g.scale.setScalar(1.6);
  return {
    g,
    set(a, k, col) {
      rot.forEach((b, i) => {
        b.rotation.y = k * (i % 2 ? 43 : -43);
      });
      eye.color.set(col).multiplyScalar(0.35 + a * 5);
      led.color.set(col).multiplyScalar(0.4 + a * 4);
      L.color.set(col);
      L.intensity = 4 + a * 60;
    },
  };
}
export function satellite() {
  const g = new THREE.Group(),
    r = rng(9),
    foil = canvasTex(
      256,
      256,
      (c) => {
        c.fillStyle = "#808080";
        c.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 300; i++) {
          c.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "0,0,0"},${r() * 0.3})`;
          c.beginPath();
          const x = r() * 256,
            y = r() * 256;
          c.moveTo(x, y);
          for (let j = 0; j < 3; j++) c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60);
          c.fill();
        }
      },
      false,
    );
  const gold = std(0xe0a24a, 0.26, 1, { bumpMap: foil, bumpScale: 5 }),
    wh = std(0xe8eaec, 0.45, 0.2),
    dk = std(0x15181c, 0.4, 0.7),
    lens = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cell = canvasTex(256, 128, (c) => {
    c.fillStyle = "#0a1534";
    c.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 8; x++) {
        const q = c.createLinearGradient(x * 32, y * 32, x * 32 + 32, y * 32 + 32);
        q.addColorStop(0, "#1c3a86");
        q.addColorStop(1, "#0c1a48");
        c.fillStyle = q;
        c.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29);
        c.fillStyle = "rgba(205,220,255,.35)";
        c.fillRect(x * 32 + 10, y * 32 + 2, 0.8, 28);
        c.fillRect(x * 32 + 21, y * 32 + 2, 0.8, 28);
      }
  });
  const pan = new THREE.MeshPhysicalMaterial({ map: cell, roughness: 0.22, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.08 }),
    add = (geo, m, x = 0, y = 0, z = 0, f) => {
      const q = new THREE.Mesh(geo, m);
      q.position.set(x, y, z);
      if (f) f(q);
      q.castShadow = q.receiveShadow = true;
      g.add(q);
      return q;
    };
  add(new RoundedBoxGeometry(1.1, 1.5, 1.1, 3, 0.06), gold);
  add(new THREE.BoxGeometry(1.16, 0.14, 1.16), dk, 0, 0.5);
  add(new THREE.BoxGeometry(0.7, 0.5, 0.08), wh, 0, 0.1, 0.57);
  add(new THREE.CylinderGeometry(0.24, 0.28, 0.4, 28), dk, 0, -0.9, 0.1);
  add(new THREE.SphereGeometry(0.19, 24, 16), lens, 0, -1.08, 0.1);
  add(
    new THREE.SphereGeometry(0.72, 40, 20, 0, 6.3, 0, 1.0),
    new THREE.MeshStandardMaterial({ color: 0xf2f3f4, roughness: 0.4, metalness: 0.15, side: THREE.DoubleSide }),
    0.1,
    1.12,
    0.1,
    (q) => {
      q.rotation.x = Math.PI + 0.5;
    },
  );
  add(new THREE.CylinderGeometry(0.02, 0.02, 0.75, 8), dk, 0.1, 1.32, 0.3, (q) => {
    q.rotation.x = 0.5;
  });
  [-1, 1].forEach((d) => {
    add(new THREE.CylinderGeometry(0.045, 0.045, 0.7, 10), wh, d * 0.88, 0, 0, (q) => {
      q.rotation.z = Math.PI / 2;
    });
    for (let n = 0; n < 3; n++) {
      add(new THREE.BoxGeometry(1.32, 1.5, 0.045), pan, d * (1.9 + n * 1.4), 0, 0);
      add(new THREE.BoxGeometry(1.38, 1.56, 0.025), wh, d * (1.9 + n * 1.4), 0, -0.012);
    }
  });
  const L = new THREE.PointLight(0xffffff, 0, 18, 1.6);
  L.position.set(0, -1.6, 1);
  g.add(L);
  return {
    g,
    set(a, k, col) {
      lens.color.set(col).multiplyScalar(0.3 + a * 6);
      L.color.set(col);
      L.intensity = a * 40;
    },
  };
}

// D. drones over the campus at night
export function night({ R, scene, room }, A = {}) {
  const U = PLAN.name === "apu",
    [LX, LZ] = PLAN.L;
  scene.fog = new THREE.FogExp2(0x2a3a4e, 0.0098);
  scene.environment = room(0.02);
  scene.environmentIntensity = 0.16;
  scene.add(
    sky([
      [0, "#02060d"],
      [0.32, "#06111f"],
      [0.38, "#0f2a47"],
      [0.45, "#2c4a68"],
      [0.478, "#8a7270"],
      [0.489, "#b98563"],
      [0.499, "#5d5a66"],
      [0.504, "#2a3a4e"],
      [1, "#2a3a4e"],
    ]),
  );
  const gt = groundTex(true),
    RF = new Reflector(new THREE.PlaneGeometry(40, 40), {
      textureWidth: 1024,
      textureHeight: 576,
      clipBias: 0.003,
      multisample: 0,
      shader: {
        name: "wet",
        uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tMap: { value: gt } },
        vertexShader:
          "uniform mat4 textureMatrix;varying vec4 vP;varying vec2 vU;varying vec3 vW;void main(){vU=uv;vP=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader:
          "uniform sampler2D tDiffuse,tMap;varying vec4 vP;varying vec2 vU;varying vec3 vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=vP.xy/vP.w;float w=smoothstep(.36,.7,n(vW.xz*.42)*.65+n(vW.xz*1.7)*.35);vec3 s=vec3(0.);float b=mix(.013,.0025,w);for(int i=0;i<9;i++){float a=float(i)*2.4;vec2 o=vec2(cos(a)*.35,sin(a)*1.7)*sqrt(float(i)/9.)*b;o+=(h(vW.xz*31.+float(i))-.5)*b*.5;s+=min(texture2D(tDiffuse,p+o).rgb,vec3(3.));}s/=9.;vec3 g=texture2D(tMap,vU).rgb;gl_FragColor=vec4(g*mix(1.,.6,w)+s*mix(.17,.62,w),1.);}",
      },
    });
  RF.rotation.x = -Math.PI / 2;
  scene.add(RF);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), std(0x0a0d11, 0.9));
  far.rotation.x = -Math.PI / 2;
  far.position.y = -0.03;
  scene.add(far);
  const C = (U ? apuCampus : campus)({ glass: 0x0c1722, frame: 0x4d565f, lit: 0.5, warm: 0.52, glow: 1.7, env: 1.8, lamp: 70, frameHot: 0.3 });
  scene.add(C.group, lampPosts(true), city({ color: 0x141b23, glow: 1.1 }));
  const mv = cars(true);
  scene.add(mv, trees(treeSpots(U ? 60 : 46, 12, U ? 19.5 : 15.5), 0x3d5a3c));
  if (U) {
    const q = rng(66),
      F = [];
    while (F.length < 210) {
      const x = (q() - 0.5) * 130,
        z = q() * 100 - 78,
        m = Math.max(Math.abs(x), Math.abs(z));
      if (m > 21.5 && m < 64) F.push([x, z, 1.3 + q() * 1.5]);
    }
    scene.add(trees(F, 0x3a563a, 8));
  }
  const moon = new THREE.DirectionalLight(0x9cc0f2, 1.7);
  moon.position.set(-24, 34, 14);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 5, far: 90 });
  moon.shadow.bias = -0.0006;
  scene.add(moon, new THREE.HemisphereLight(0x2c4866, 0x2a1c10, 0.7));
  const pos = U ? [V(-11, 12.6, 9), V(-3.4, 16.6, 6), V(9.6, 13.4, 10)] : [V(-10.5, 14.5, 7), V(-4.6, 19.5, 5.5), V(7.4, 14.2, 7.2)],
    D = pos.map((p, i) => {
      const d = drone();
      d.g.position.copy(p);
      d.g.rotation.y = 0.5 - i * 0.5;
      scene.add(d.g);
      return d;
    });
  const dev = topOf("Labs", 0.1),
    desk = topOf("Help desk", 0.1),
    scan = cone(pos[1].clone().add(V(0, -0.4, 0)), V(LX, 0, LZ), U ? 6 : 5.4, 0xffd9b0);
  scene.add(scan.mesh);
  const dn = (p) => p.clone().add(V(0, -0.35, 0)),
    W = 0xffb27a,
    B = 0xffe6c8;
  const SL = siteLabels({ halo: "rgba(6,12,20,.8)", color: "#e6edf5" });
  return {
    ...(U ? { look: V(0.4, 6.9, 0), dist: 61, az: 0.42, el: 0.235, exposure: 1.55 } : { look: V(-0.4, 9.6, 0), dist: 60, az: 0.34, el: 0.2, exposure: 1.45 }),
    bloom: [0.42, 0.55, 0.82],
    vignette: 0.62,
    sway: 0.2,
    paths: [
      { curve: arc(dev, dn(pos[0]), 2, V(-2, 0, 0)), color: 0xff4a2a },
      { curve: arc(dn(pos[0]), dn(pos[1]), 3), color: W },
      null,
      { curve: arc(dn(pos[1]), dn(pos[2]), 3.4), color: W },
      { curve: arc(dn(pos[2]), desk, 1, V(3, 0, 0)), color: B },
      { curve: arc(desk, dev, 15), color: 0x59ffab },
    ],
    update(s) {
      C.set(s.bad, s.ok, s.desk, s.k);
      mv.userData.tick(s.k);
      scan.set(s.scan, s.k);
      D.forEach((d, i) => {
        d.g.position.y = pos[i].y + 0.12 * Math.sin(s.k * 1.3 + i * 2);
        d.g.rotation.z = 0.03 * Math.sin(s.k + i);
        d.set(s.act[i], s.k, s.act[i] > 0.05 ? 0xff8a4c : 0xbfe0ff);
      });
    },
    labels: (i, a) => [
      ...SL,
      ...pos.map((p, j) => ({
        at: p.clone().add(V(0, 0.6, 0)),
        text: NAMES[j],
        big: 1,
        up: 24,
        color: a[j] > 0.3 ? "#ffc79a" : "#fff",
        halo: "rgba(6,12,20,.7)",
      })),
    ],
  };
}

// E. campus station above the real Earth
export function orbit({ scene, room, R }, A) {
  const AP = PLAN.name === "apu",
    [LX, LZ] = PLAN.L;
  scene.background = new THREE.Color(0x010204);
  scene.environment = room(0.02);
  scene.environmentIntensity = 0.2;
  const sunD = V(0.82, 0.36, -0.44).normalize(),
    load = async (u, srgb = true) => {
      let t;
      try {
        const b = await (await fetch(u)).blob();
        t = new THREE.Texture(await createImageBitmap(b, { imageOrientation: "flipY" }));
        t.flipY = false;
      } catch (e) {
        t = await new Promise((ok) => new THREE.TextureLoader().load(u, ok, undefined, () => ok(new THREE.Texture())));
      }
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
      t.wrapS = THREE.RepeatWrapping;
      t.needsUpdate = true;
      return t;
    };
  const r = rng(4),
    sp = [],
    sc = [];
  for (let i = 0; i < 5200; i++) {
    const a = r() * 6.28,
      y = r() * 2 - 1,
      q = Math.sqrt(1 - y * y),
      m = Math.pow(r(), 5) * 2.4 + 0.12;
    sp.push(Math.cos(a) * q * 900, y * 900, Math.sin(a) * q * 900);
    const t = r();
    sc.push(m * (t < 0.2 ? 0.7 : 1), m * 0.9, m * (t > 0.8 ? 0.7 : 1));
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  sg.setAttribute("color", new THREE.Float32BufferAttribute(sc, 3));
  scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true })));
  const E = new THREE.Group(),
    ER = 150;
  E.position.set(-8, -180, -136);
  scene.add(E);
  const U = { tD: { value: null }, tN: { value: null }, tC: { value: null }, uS: { value: sunD }, uT: { value: 0 }, uOn: { value: 0 } };
  const vs =
    "varying vec2 vU;varying vec3 vN,vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}";
  const earth = new THREE.Mesh(
    new THREE.SphereGeometry(ER, 192, 128),
    new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: vs,
      fragmentShader: `uniform sampler2D tD,tN,tC;uniform vec3 uS;uniform float uT,uOn;varying vec2 vU;varying vec3 vN,vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.13+3.1;a*=.5;}return s;}
void main(){vec3 N=normalize(vN),E=normalize(cameraPosition-vW);float d=dot(N,uS);vec3 day=texture2D(tD,vU).rgb;float sea=smoothstep(.02,.12,day.b-day.r);vec3 ni=texture2D(tN,vU).rgb;vec2 q=vU+vec2(uT*.00012,0.);float fbm=fb(q*vec2(420.,210.));float cl=texture2D(tC,q).r;cl=smoothstep(.18,.95,cl*(.62+.75*fbm));float sh=texture2D(tC,q+vec2(-.0016,.0008)).r*.5;float lit=smoothstep(-.12,.5,d);vec3 H=normalize(uS+E);float sp=pow(max(dot(N,H),0.),70.)*sea*(1.-cl);vec3 c=pow(day,vec3(1.12))*1.25*(1.-sh*.55)*lit;c+=vec3(1.,.82,.6)*sp*1.5*lit;c=mix(c,vec3(1.)*(.12+lit*1.05)*mix(vec3(1.,.55,.32),vec3(1.),smoothstep(0.,.35,d))*max(lit,.02),cl*.92);float nt=1.-smoothstep(-.18,.06,d);c+=pow(ni,vec3(1.5))*vec3(1.6,1.1,.62)*2.6*nt*(1.-cl*.8);float f=pow(1.-max(dot(N,E),0.),2.6);c+=mix(vec3(1.,.42,.16),vec3(.25,.52,1.),smoothstep(-.05,.3,d))*f*smoothstep(-.2,.25,d)*1.1;gl_FragColor=vec4(c*uOn,1.);}`,
    }),
  );
  E.add(earth);
  const atm = new THREE.Mesh(
    new THREE.SphereGeometry(ER * 1.028, 192, 128),
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      vertexShader: vs,
      fragmentShader:
        "uniform vec3 uS;uniform float uOn;varying vec3 vN,vW;void main(){vec3 E=normalize(cameraPosition-vW);float g=max(dot(normalize(-vN),E),0.);float d=dot(normalize(vN),uS);float a=pow(smoothstep(0.,.24,g),1.7);vec3 c=mix(vec3(1.,.4,.14),vec3(.3,.58,1.),smoothstep(-.02,.28,d));gl_FragColor=vec4(c*a*smoothstep(-.22,.2,d)*2.1*uOn,1.);}",
    }),
  );
  E.add(atm);
  E.rotation.set(1.02, -2.86, 0.1);
  const ready = Promise.all([load(A.day), load(A.night), load(A.clouds, false)]).then(([a, b, c]) => {
    U.tD.value = a;
    U.tN.value = b;
    U.tC.value = c;
    U.uOn.value = 1;
  });
  const sun = new THREE.DirectionalLight(0xfff1dd, 4.3);
  sun.position
    .copy(sunD)
    .multiplyScalar(60)
    .add(V(10, 14, 38));
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 5, far: 140 });
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  scene.add(sun, new THREE.HemisphereLight(0x223046, 0x2f5fa8, 1.15));
  const rim = new THREE.DirectionalLight(0x5f9dff, 0.7);
  rim.position.set(-20, -10, 12);
  scene.add(rim);
  // station deck
  const S = new THREE.Group();
  scene.add(S);
  const RR = AP ? 25 : 20.4,
    disc = new THREE.Mesh(new THREE.CylinderGeometry(RR, RR, 0.5, 96), [
      std(0xaab0b6, 0.4, 0.8),
      new THREE.MeshStandardMaterial({ map: AP ? apuGround(false, [], 52) : groundTex(false), roughness: 0.9 }),
      std(0x40464d, 0.5, 0.8),
    ]);
  disc.geometry.attributes.uv &&
    (() => {
      const p = disc.geometry.attributes.position,
        u = disc.geometry.attributes.uv,
        nrm = disc.geometry.attributes.normal;
      for (let i = 0; i < p.count; i++) if (nrm.getY(i) > 0.5) u.setXY(i, p.getX(i) / (AP ? 52 : 40) + 0.5, 0.5 - p.getZ(i) / (AP ? 52 : 40));
    })();
  disc.position.y = -0.25;
  disc.receiveShadow = true;
  S.add(disc);
  const metal = std(0xc3c8cd, 0.34, 0.85),
    dark = std(0x2b3036, 0.45, 0.8);
  [
    [RR + 0.25, 0.34, -0.18],
    [RR + 0.1, 0.2, -1.35],
  ].forEach(([q, t, y]) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(q, t, 16, 140), metal);
    m.rotation.x = Math.PI / 2;
    m.position.y = y;
    m.castShadow = true;
    S.add(m);
  });
  const hull = new THREE.Mesh(new THREE.CylinderGeometry(RR - 0.5, RR - 9.4, 3, 72, 6), dark);
  hull.position.y = -2;
  S.add(hull);
  const kn = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * 6.283;
    kn.push([Math.cos(a) * (RR + 0.1), -0.8, Math.sin(a) * (RR + 0.1), 0.16, 1.2, 0.4, -a]);
    if (i % 2) kn.push([Math.cos(a) * (RR - 4), -2.2, Math.sin(a) * (RR - 4), 1.6, 0.5, 0.8, -a]);
  }
  S.add(inst(BOX, metal, kn));
  const wl = [];
  for (let i = 0; i < 144; i++) {
    const a = (i / 144) * 6.283;
    if (i % 6 !== 0) wl.push([Math.cos(a) * (RR + 0.22), -0.78, Math.sin(a) * (RR + 0.22), 0.1, 0.28, 0.46, -a]);
  }
  S.add(inst(BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.1) }), wl, false));
  const C = (AP ? apuCampus : campus)({
    glass: 0x223446,
    frame: 0xe9ebee,
    roof: 0xcfd3d7,
    plant: 0xb9bec4,
    lit: 0.34,
    warm: 0.6,
    glow: 0.5,
    metal: 0.75,
    env: 3.2,
    rough: 0.1,
    hot: 2.4,
    lamp: 26,
    frameHot: 0.25,
  });
  S.add(
    C.group,
    lampPosts(false),
    trees(
      treeSpots(AP ? 120 : 80, 21, AP ? 23 : 14)
        .filter(([x, z]) => Math.hypot(x, z) < RR - 1.2)
        .map(([x, z, s]) => [x, z, s * 0.72]),
      0x7d9468,
    ),
  );
  const mv = cars(false, AP ? RR - 0.8 : 99);
  if (!AP) mv.scale.setScalar(0.9);
  S.add(mv);
  const pos = AP ? [V(-17, 13.5, 8), V(-2.4, 19, 3), V(20, 17, 8)] : [V(-15.5, 13.5, 6), V(-2.4, 20, 2), V(14.5, 13.6, 6)],
    D = pos.map((p, i) => {
      const d = satellite();
      d.g.position.copy(p);
      d.g.rotation.set(0.18, 0.42 - i * 0.34, 0.16 - i * 0.16);
      d.g.scale.setScalar(1.12);
      scene.add(d.g);
      return d;
    });
  const dn = (p) => p.clone().add(V(0, -1.2, 0.1)),
    dev = topOf("Labs", 0.1),
    desk = topOf("Help desk", 0.1),
    scan = cone(dn(pos[1]), V(LX, 0, LZ), 6, 0xffe2c0);
  scene.add(scan.mesh);
  const B = 0xffe3c4;
  const SL = siteLabels({ halo: "rgba(4,8,14,.72)", color: "#fff" });
  return {
    ready,
    ...(AP ? { look: V(0, 5.6, 0), dist: 88, az: 0.36, el: 0.27 } : { look: V(0, 7.6, 0), dist: 78, az: 0.3, el: 0.2 }),
    exposure: 1.02,
    bloom: [0.36, 0.5, 0.9],
    vignette: 0.4,
    sway: 0.17,
    grain: 0.025,
    paths: [
      { curve: arc(dev, dn(pos[0]), 1, V(-2, 0, 0)), color: 0xff4322 },
      { curve: arc(dn(pos[0]), dn(pos[1]), 2.4), color: B },
      null,
      { curve: arc(dn(pos[1]), dn(pos[2]), 2.6), color: B },
      { curve: arc(dn(pos[2]), desk, 1, V(2.4, 0, 0)), color: B },
      { curve: arc(desk, dev, 14), color: 0x4dffa6 },
    ],
    update(s) {
      C.set(s.bad, s.ok, s.desk, s.k);
      mv.userData.tick(s.k);
      U.uT.value = s.k * 6;
      scan.set(s.scan * 1.2, s.k);
      D.forEach((d, i) => {
        d.g.position.y = pos[i].y + 0.16 * Math.sin(s.k * 0.6 + i * 2);
        d.set(s.act[i], s.k, s.act[i] > 0.05 ? 0xff7a3c : 0x9fd0ff);
      });
    },
    labels: (i, a) => [
      ...SL,
      ...pos.map((p, j) => ({
        at: p.clone().add(V(0, 1.9, 0)),
        text: NAMES[j],
        big: 1,
        up: 14,
        color: a[j] > 0.3 ? "#ffbf94" : "#fff",
        halo: "rgba(2,4,8,.7)",
      })),
    ],
  };
}

// F. three sheets of glass: campus, network, agents
export function layers({ scene, room }) {
  const AP = PLAN.name === "apu",
    [LX, LZ] = PLAN.L,
    [DX, DZ] = PLAN.D,
    LH = (SITES.find((s) => s.n === "Labs").H ?? 6 * FH) + 0.6,
    HH = (SITES.find((s) => s.n === "Help desk").H ?? 4 * FH) + 0.6;
  scene.add(
    sky([
      [0, "#01090a"],
      [0.42, "#04191a"],
      [0.56, "#0b3330"],
      [0.75, "#041615"],
      [1, "#010707"],
    ]),
  );
  scene.environment = room(0.04);
  scene.environmentIntensity = 0.3;
  const Y = AP ? [15, -1.4, -16] : [11, -0.6, -12.4],
    S = AP ? 40 : 34,
    key = new THREE.DirectionalLight(0xbfe6ff, 1.5);
  key.position.set(-20, 44, 22);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -28, right: 28, top: 32, bottom: -32, near: 5, far: 110 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.04;
  key.shadow.radius = 5;
  scene.add(key, new THREE.HemisphereLight(0x5f9c98, 0x0c1a18, 0.9));
  const slab = (y, col, op) => {
    const g = new THREE.Group();
    g.position.y = y;
    const m = new THREE.Mesh(
      new RoundedBoxGeometry(S, 0.9, S, 6, 0.4),
      new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.55, metalness: 0.5, opacity: op, envMapIntensity: 1.4 }),
    );
    m.position.y = -0.45;
    m.receiveShadow = true;
    g.add(m);
    const q = S / 2 + 0.02,
      tr = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 1.5, 1.35).multiplyScalar(op) });
    g.add(
      inst(
        BOX,
        tr,
        [
          [0, -0.45, q, S - 0.8, 0.07, 0.05],
          [0, -0.45, -q, S - 0.8, 0.07, 0.05],
          [q, -0.45, 0, 0.05, 0.07, S - 0.8],
          [-q, -0.45, 0, 0.05, 0.07, S - 0.8],
        ],
        false,
      ),
    );
    scene.add(g);
    return g;
  };
  const top = slab(Y[0], 0x223033, 1),
    mid = slab(Y[1], 0x0f2a2c, 1.1),
    bot = slab(Y[2], 0x0a1d20, 1.1);
  const C = (AP ? apuCampus : campus)({
    glass: 0x10201f,
    frame: 0x6a7a7c,
    roof: 0x4d5b5d,
    plant: 0x7d8a8c,
    lit: 0.56,
    warm: 0.5,
    glow: 1.55,
    metal: 0.8,
    rough: 0.13,
    env: 2.4,
    lamp: 60,
    frameHot: 0.3,
  });
  top.add(C.group, lampPosts(true));
  const mv = cars(true, AP ? 19.6 * 1.41 : 99);
  if (!AP) mv.scale.setScalar(0.83);
  top.add(mv);
  top.add(trees(treeSpots(AP ? 60 : 48, 40, AP ? 19 : 15.5), 0x55786a));
  const pg = new THREE.PlaneGeometry(S - 1, S - 1),
    pu = pg.attributes.uv;
  for (let i = 0; i < pu.count; i++) pu.setXY(i, 0.5 + (pu.getX(i) - 0.5) * ((S - 1) / 40), 0.5 + (pu.getY(i) - 0.5) * ((S - 1) / 40));
  const pv = new THREE.Mesh(
    pg,
    new THREE.MeshStandardMaterial({
      map: groundTex(true),
      roughness: 0.6,
      metalness: 0.2,
      emissiveMap: groundTex(true),
      emissive: 0xffffff,
      emissiveIntensity: 0.8,
    }),
  );
  pv.rotation.x = -Math.PI / 2;
  pv.position.y = 0.015;
  pv.receiveShadow = true;
  top.add(pv);
  // network sheet
  const steel = std(0x8b999b, 0.3, 0.8),
    slate = std(0x0b1213, 0.4, 0.6),
    lampB = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 3.4, 2.5) }),
    hub = V(0, 0, 0),
    sw = AP ? PLAN.nodes.map(([x, z]) => V(x, 0, z)) : SITES.map((s) => V(s.x, 0, s.z));
  if (AP) mid.add(apuInside());
  const _z = 0,
    kz = AP ? 0.62 : 1,
    rk = [],
    fr = [],
    led = [];
  sw.forEach((p, i) => {
    rk.push([p.x, 0.75 * kz, p.z, 2 * kz, 1.5 * kz, 1.3 * kz]);
    for (let u = 0; u < 5; u++) {
      fr.push([p.x, (0.28 + u * 0.26) * kz, p.z + 0.66 * kz, 1.78 * kz, 0.19 * kz, 0.03]);
      for (let q = 0; q < 6; q++) led.push([p.x + (-0.72 + q * 0.15) * kz, (0.28 + u * 0.26) * kz, p.z + 0.69 * kz, 0.05, 0.05, 0.02]);
    }
  });
  mid.add(inst(new RoundedBoxGeometry(1, 1, 1, 3, 0.06), steel, rk), inst(BOX, slate, fr), inst(BOX, lampB, led, false));
  const fibre = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 1.45, 1.3) }),
    bend = (a, b) => {
      const c = new THREE.CurvePath(),
        k = V(b.x, a.y, a.z),
        r = 1.1,
        u = k.clone().sub(a),
        v = b.clone().sub(k);
      if (u.length() < 0.2 || v.length() < 0.2) return new THREE.LineCurve3(a, b);
      const p = k.clone().sub(u.clone().setLength(Math.min(r, u.length() / 2))),
        q = k.clone().add(v.clone().setLength(Math.min(r, v.length() / 2)));
      c.add(new THREE.LineCurve3(a, p));
      c.add(new THREE.QuadraticBezierCurve3(p, k, q));
      c.add(new THREE.LineCurve3(q, b));
      return c;
    };
  if (AP)
    for (let j = -1; j <= 1; j++)
      mid.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V(0.3 + j * 0.34, 0.16, 13), V(0.3 + j * 0.34, 0.16, -15.5)), 4, 0.065, 10), fibre));
  sw.forEach((p, i) => {
    if (p.length() < 1) return;
    for (let j = -1; j <= 1; j++) {
      const o = j * 0.34,
        m = new THREE.Mesh(new THREE.TubeGeometry(bend(V(p.x, 0.14, p.z + o), V(AP ? 0.3 + o : o, 0.14, AP ? p.z : 0)), 60, 0.065, 10), fibre);
      mid.add(m);
    }
  });
  const riser = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 1.05, 0.95), transparent: true, opacity: 0.75 });
  sw.forEach((p) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, Y[0] - Y[1] - 2.4, 16), riser);
    m.position.set(p.x, (Y[0] + Y[1]) / 2 + 0.7, p.z);
    scene.add(m);
  });
  // agents sheet
  const OS = AP ? 1.9 : 1.65,
    AZ = AP ? 9 : 7.5,
    pos = [-1, 0, 1].map((q) => V(q * (AP ? 12.4 : 10.6), Y[2] + 2.6 * OS, AZ)),
    O = pos.map((p, i) => {
      const g = new THREE.Group();
      g.position.copy(p);
      const sh = new THREE.Mesh(
          new THREE.SphereGeometry(2.15, 64, 48),
          new THREE.MeshPhysicalMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.13,
            roughness: 0.02,
            metalness: 0.2,
            clearcoat: 1,
            envMapIntensity: 5,
            side: THREE.DoubleSide,
            depthWrite: false,
          }),
        ),
        co = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.86, 12),
          new THREE.MeshStandardMaterial({ color: 0x9fd8d0, roughness: 0.3, emissive: 0xffffff, emissiveIntensity: 0 }),
        ),
        rings = [1.25, 1.5, 1.75].map((q) => {
          const m = new THREE.Mesh(
            new THREE.TorusGeometry(q, 0.035, 12, 90),
            new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.9, emissive: 0xffffff, emissiveIntensity: 0 }),
          );
          g.add(m);
          return m;
        }),
        base = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.8, 0.5, 60), std(0x9fadaf, 0.25, 0.85));
      base.position.y = -2.45;
      base.castShadow = true;
      const L = new THREE.PointLight(0xffffff, 0, 16, 1.5);
      g.add(co, base, L, sh);
      g.scale.setScalar(OS);
      scene.add(g);
      return { g, co, rings, L };
    });
  const dt = V(LX, Y[0], LZ),
    dm = V(LX, Y[1] + 1.2, LZ),
    hm = V(DX, Y[1] + 1.2, DZ),
    ht = V(DX, Y[0], DZ),
    roof = Y[0] + LH,
    line = (...p) => {
      const c = new THREE.CurvePath();
      for (let i = 1; i < p.length; i++) c.add(new THREE.LineCurve3(p[i - 1], p[i]));
      return c;
    };
  const scan = new THREE.Mesh(
    new THREE.BoxGeometry(AP ? 10.6 : 7.6, 0.06, AP ? 5.4 : 5.8),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(2, 1.1, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scene.add(scan);
  const probe = signal(arc(pos[1], dm, 0, V(0, 1, 5)), 0xffb27a, { r: 0.09, glow: null });
  scene.add(probe.g);
  const q = { r: 0.1, size: 3.2, light: 50 };
  const SL = siteLabels({ color: "#e8f4f2", halo: "rgba(2,14,14,.8)" })
      .filter((l) => !AP || !["Spine", "Courtyard"].includes(l.text))
      .map((l) => ({ ...l, at: l.at.add(V(0, Y[0], 0)) })),
    IN = AP ? PLAN.rooms.map(([n, x, z, h]) => ({ at: V(x, Y[1] + h, z), text: n, up: 12, color: "#d8f5ee", halo: "rgba(2,14,14,.85)" })) : [];
  return {
    look: V(0, AP ? 1.2 : 1.9, 0),
    dist: AP ? 134 : 111,
    az: 0.5,
    el: AP ? 0.4 : 0.29,
    exposure: 1.35,
    bloom: [0.42, 0.55, 0.8],
    vignette: 0.5,
    grain: 0.025,
    sway: 0.16,
    past: 0.35,
    paths: [
      { curve: line(V(LX, roof, LZ), dt, dm, V(LX, Y[2] + 9, LZ + 0.6), pos[0]), color: 0xff4a24, ...q },
      { curve: arc(pos[0], pos[1], 3), color: 0xffb27a, ...q },
      null,
      { curve: arc(pos[1], pos[2], 3), color: 0xffb27a, ...q },
      { curve: line(pos[2], V(DX, Y[2] + 9, DZ + 0.6), hm, ht, V(DX, Y[0] + HH, DZ)), color: 0xffb27a, ...q },
      { curve: line(V(DX, Y[0] + 1, DZ), hm, V(DX, Y[1] + 1.2, DZ - 2.6), V(LX, Y[1] + 1.2, LZ - 2.6), dm, V(LX, roof, LZ)), color: 0x59ffab, ...q },
    ],
    update(s) {
      C.set(s.bad, s.ok, s.desk, s.k);
      mv.userData.tick(s.k);
      O.forEach((o, i) => {
        const a = s.act[i];
        o.co.material.emissive.set(a > 0.05 ? 0xff8a4c : 0x3fd8c0);
        o.co.material.emissiveIntensity = 0.7 + a * 3.4;
        o.co.scale.setScalar(1 + a * 0.16 + a * 0.05 * Math.sin(s.k * 6));
        o.L.color.set(0xff6a2a);
        o.L.intensity = 8 + a * 130;
        o.rings.forEach((r, j) => {
          r.rotation.set(s.k * (0.3 + j * 0.2) * (1 + a) + j, s.k * 0.4 * (j % 2 ? 1 : -1) + i, 0);
          r.material.emissive.set(0xff7a3c);
          r.material.emissiveIntensity = a * 0.8;
        });
      });
      probe.set(s.scan, s.scan, s.k, false);
      scan.material.opacity = s.scan * 0.4;
      scan.position.set(LX, Y[0] + 0.3 + (LH / 2) * (1 + Math.sin(s.k * 2.4)), LZ);
    },
    labels: (i, a) => [
      ...SL,
      ...IN,
      ...pos.map((p, j) => ({ at: V(p.x, Y[2], AP ? 17.4 : 14.6), text: NAMES[j], bare: 1, color: "#fff" })),
      ...["Campus", AP ? "Inside" : "Network", "Agents"].map((n, j) => ({ at: V(-S / 2 - 3.6, Y[j] - 0.6, S / 2), text: n, bare: 1, color: "#8fd6ca" })),
    ],
  };
}

// G. mission control with a holographic campus
export function control({ scene, room }) {
  const AP = PLAN.name === "apu",
    [LX, LZ] = PLAN.L;
  scene.background = new THREE.Color(0x05070a);
  scene.fog = new THREE.FogExp2(0x070b10, 0.0085);
  scene.environment = room(0.04);
  scene.environmentIntensity = 0.42;
  const blk = std(0x14181d, 0.42, 0.5),
    pan = std(0x1f252c, 0.6, 0.3),
    H = AP ? 0.46 : 0.5,
    TY = 5;
  const RF = new Reflector(new THREE.PlaneGeometry(170, 120), {
    textureWidth: 1024,
    textureHeight: 576,
    clipBias: 0.003,
    multisample: 0,
    shader: {
      name: "floor",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader:
        "uniform mat4 textureMatrix;varying vec4 vP;varying vec3 vW;void main(){vP=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      fragmentShader:
        "uniform sampler2D tDiffuse;varying vec4 vP;varying vec3 vW;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}void main(){vec2 p=vP.xy/vP.w;vec3 s=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4;vec2 o=vec2(cos(a)*.5,sin(a)*1.6)*sqrt(float(i)/12.)*.011;s+=min(texture2D(tDiffuse,p+o).rgb,vec3(2.));}s/=12.;vec2 g=abs(fract(vW.xz/4.)-.5);float j=smoothstep(.488,.498,max(g.x,g.y))*exp(-max(0.,20.-vW.z)*.05);gl_FragColor=vec4(vec3(.008,.01,.013)*(1.-j*.7)+s*.62*(1.-j*.5),1.);}",
    },
  });
  RF.rotation.x = -Math.PI / 2;
  scene.add(RF);
  // screens are real canvases, redrawn as the ticket moves
  const F = "Barlow, sans-serif",
    mk = (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return { c, x: c.getContext("2d"), t, w, h };
    },
    scr = [0, 1, 2].map(() => mk(900, 560)),
    wall = mk(2400, 300);
  const info = [
    ["Finds the device", ["Report", "I can’t get into lab 3"], ["Device", "door-lab-3"]],
    ["Finds the fault", ["Power", "Off"], ["Finding", "Check the power supply"]],
    ["Checks the fix", ["Steps match the finding", "Yes"], ["Asks anyone to open equipment", "No"]],
  ];
  const drawS = (j, a, done, k) => {
    const { x, w, h, t } = scr[j];
    const hot = a > 0.3;
    x.fillStyle = hot ? "#1c0f08" : "#070e14";
    x.fillRect(0, 0, w, h);
    x.fillStyle = hot ? "#ff9a5c" : done ? "#9fdcc0" : "#7fa3b8";
    x.fillRect(0, 0, w, 10);
    x.font = `600 84px ${F}`;
    x.textAlign = "left";
    x.fillStyle = hot ? "#fff" : done ? "#e6fff3" : "#a9c2d0";
    x.fillText(NAMES[j], 44, 110);
    x.font = `500 36px ${F}`;
    x.fillStyle = hot ? "#ffc7a0" : "#6f8fa1";
    x.fillText(info[j][0], 46, 162);
    [1, 2].forEach((n) => {
      const y = 235 + (n - 1) * 118;
      x.font = `500 32px ${F}`;
      x.fillStyle = hot ? "#ffb486" : "#58788a";
      x.fillText(info[j][n][0], 46, y);
      x.font = `600 50px ${F}`;
      x.fillStyle = hot || done ? "#fff" : "#2c4352";
      x.fillText(hot || done ? info[j][n][1] : "Waiting", 46, y + 52);
    });
    x.lineWidth = 5;
    x.strokeStyle = hot ? "#ff7a3c" : "#24485c";
    x.beginPath();
    for (let i = 0; i <= 160; i++) {
      const X = 46 + i * 5.05,
        Y = 500 + (hot ? 34 : 5) * Math.sin(i * 0.35 + k * 9) * Math.sin(i * 0.07 + k * 2);
      i ? x.lineTo(X, Y) : x.moveTo(X, Y);
    }
    x.stroke();
    t.needsUpdate = true;
  };
  const drawW = (s) => {
    const { x, w, h, t } = wall,
      N = ["Report", "Intake", "Diagnosis", "Reviewer", "Help desk", "Fixed"];
    x.fillStyle = "#060c11";
    x.fillRect(0, 0, w, h);
    x.font = `600 74px ${F}`;
    x.textAlign = "center";
    N.forEach((n, j) => {
      const X = 200 + j * 400,
        on = j === s.i,
        d = j < s.i;
      if (j) {
        x.fillStyle = d || on ? "#ff8a4c" : "#1d3340";
        x.fillRect(X - 400 + 34, 92, 332, 8);
      }
      x.beginPath();
      x.arc(X, 96, on ? 30 : 22, 0, 7);
      x.fillStyle = on ? (j === 5 ? "#4dffa6" : "#ff7a3c") : d ? "#ffb486" : "#1d3340";
      x.fill();
      x.fillStyle = on ? "#fff" : d ? "#c9d8e0" : "#4f6f80";
      x.fillText(n, X, 214);
    });
    t.needsUpdate = true;
  };
  const glowM = (t, g = 1) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(g, g, g), fog: false }),
    frame = (w, h, x, y, z, ry, t, g) => {
      const q = new THREE.Group();
      q.position.set(x, y, z);
      q.rotation.y = ry;
      const b = new THREE.Mesh(new RoundedBoxGeometry(w + 0.7, h + 0.7, 0.6, 3, 0.12), blk);
      b.position.z = -0.34;
      const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glowM(t, g));
      q.add(b, s);
      scene.add(q);
      return q;
    };
  const SZ = [17.6, 10.95],
    sp = [V(-19.6, 14.6, -17), V(0, 14.6, -20.5), V(19.6, 14.6, -17)];
  frame(...SZ, ...sp[0].toArray(), 0.34, scr[0].t, 0.8);
  frame(...SZ, ...sp[1].toArray(), 0, scr[1].t, 0.8);
  frame(...SZ, ...sp[2].toArray(), -0.34, scr[2].t, 0.8);
  frame(45, 5.6, 0, 24.6, -21.5, 0, wall.t, 0.8);
  const wallM = new THREE.Mesh(new THREE.BoxGeometry(170, 46, 1), pan);
  wallM.position.set(0, 20, -25);
  scene.add(wallM);
  const ribs = [];
  for (let i = -20; i <= 20; i++) ribs.push([i * 4, 20, -24.3, 0.22, 46, 0.5]);
  scene.add(inst(BOX, blk, ribs, false));
  scene.add(inst(BOX, new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.72, 0.4) }), [[0, 0.5, -24, 150, 0.12, 0.1]], false));
  // consoles with small monitors
  const desk = [],
    leg = [],
    mon = [],
    back = [],
    chair = [],
    key = [],
    r = rng(14);
  [-1, 1].forEach((d) => {
    for (let n = 0; n < 4; n++) {
      const x = d * (21 + (n % 2) * 9.5),
        z = n < 2 ? 2 : 13,
        ry = d * -0.42;
      desk.push([x, 2.4, z, 8, 0.22, 2.8, ry]);
      leg.push([x, 1.2, z - 0.2, 7.4, 2.3, 1.7, ry]);
      for (let q = -1; q <= 1; q++) {
        const X = x + Math.cos(ry) * q * 2.5,
          Z = z - Math.sin(ry) * q * 2.5;
        mon.push([X, 3.8, Z - 0.4, 2.25, 1.4, 0.04, ry]);
        back.push([X, 3.8, Z - 0.46, 2.35, 1.5, 0.08, ry]);
        key.push([X, 2.53, Z + 0.7, 1.5, 0.05, 0.5, ry]);
      }
      chair.push(
        [x - 1.4, 2.6, z + 2.5, 1.5, 2.1, 0.25, ry],
        [x - 1.4, 1.6, z + 2, 1.5, 0.25, 1.4, ry],
        [x + 2, 2.6, z + 2.7, 1.5, 2.1, 0.25, ry + 0.3],
        [x + 2, 1.6, z + 2.2, 1.5, 0.25, 1.4, ry + 0.3],
      );
    }
  });
  scene.add(
    inst(new RoundedBoxGeometry(1, 1, 1, 2, 0.05), pan, desk),
    inst(BOX, blk, leg),
    inst(BOX, blk, back),
    inst(BOX, std(0x30363d, 0.5, 0.2), key),
    inst(new RoundedBoxGeometry(1, 1, 1, 4, 0.12), std(0x1b1f24, 0.7), chair),
  );
  const mt = canvasTex(512, 320, (c) => {
    c.fillStyle = "#07131b";
    c.fillRect(0, 0, 512, 320);
    c.strokeStyle = "#4fa3c4";
    c.lineWidth = 3;
    for (let q = 0; q < 3; q++) {
      c.beginPath();
      for (let i = 0; i < 60; i++) c.lineTo(20 + i * 5, 70 + q * 85 + (r() - 0.5) * 42);
      c.stroke();
    }
    for (let i = 0; i < 15; i++) {
      c.fillStyle = i % 5 === 2 ? "#ff9a5c" : "#7fb6cc";
      c.fillRect(340, 26 + i * 18, 40 + r() * 110, 7);
    }
  });
  scene.add(inst(BOX, glowM(mt, 0.85), mon, false));
  // table and hologram
  const cyl = (a, b, h, y, m) => {
    const q = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, 96), m);
    q.position.y = y;
    scene.add(q);
    return q;
  };
  cyl(11.4, 9.8, 1.1, TY - 0.9, blk);
  cyl(6.4, 8, TY - 1.4, (TY - 1.4) / 2, pan);
  const lens = cyl(10.6, 10.6, 0.06, TY - 0.33, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.08, 0.1) }));
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.9, 1.9, 2.3) });
  [10.9, 8.4].forEach((q, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(q, i ? 0.025 : 0.07, 10, 160), ringM);
    m.rotation.x = Math.PI / 2;
    m.position.y = TY - 0.3;
    scene.add(m);
  });
  const HG = new THREE.Group();
  HG.position.y = TY;
  HG.scale.setScalar(H);
  scene.add(HG);
  const UT = { value: 0 },
    holo = {};
  const hm = (col) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uT: UT, uC: { value: new THREE.Color(col) }, uG: { value: 1 } },
      vertexShader:
        "varying vec3 vN,vE,vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vec4 p=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vE=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader:
        "uniform float uT,uG;uniform vec3 uC;varying vec3 vN,vE,vP;void main(){float f=pow(clamp(1.-abs(dot(vN,vE)),0.,1.),1.6);float fl=smoothstep(.86,1.,fract(vP.y*3.05));float s=.82+.18*sin(vP.y*90.-uT*5.);gl_FragColor=vec4(uC*uG,(.05+.34*f+.34*fl)*s);}",
    });
  SITES.filter((s) => !s.ghost).forEach((s) => {
    const h = s.H ?? s.f * FH,
      g = new THREE.BoxGeometry(s.w, h, s.d, Math.round(s.w), 1, Math.round(s.d)),
      m = hm(0x7fdcff),
      b = new THREE.Mesh(g, m);
    b.position.set(s.x, h / 2, s.z);
    b.rotation.y = s.r || 0;
    const L = [];
    for (let f = 0; f <= s.f; f += AP && f + 2 <= s.f ? 2 : 1) {
      const y = (f * h) / s.f,
        a = s.w / 2,
        d = s.d / 2;
      L.push(-a, y, -d, a, y, -d, a, y, -d, a, y, d, a, y, d, -a, y, d, -a, y, d, -a, y, -d);
    }
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].forEach(([a, d]) => L.push((a * s.w) / 2, 0, (d * s.d) / 2, (a * s.w) / 2, h, (d * s.d) / 2));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(L, 3));
    const lm = new THREE.LineBasicMaterial({
        color: 0xa8e8ff,
        transparent: true,
        opacity: AP ? 0.3 : 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      l = new THREE.LineSegments(lg, lm);
    l.position.set(s.x, 0, s.z);
    l.rotation.y = s.r || 0;
    HG.add(b, l);
    if (AP) m.uniforms.uG.value = 0.5;
    if (s.n) holo[s.n] = { m, lm };
  });
  if (AP)
    apuCanopy().forEach((g) => {
      HG.add(new THREE.Mesh(g, hm(0x9fe6ff)));
    });
  if (AP) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(apuLines(), 3));
    HG.add(
      new THREE.LineSegments(
        g,
        new THREE.LineBasicMaterial({
          color: new THREE.Color(1.5, 2, 2.2),
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
  }
  const gl = [];
  for (let i = -18; i <= 18; i += 1.5) {
    const q = Math.sqrt(400 - i * i);
    gl.push(i, 0, -q, i, 0, q, -q, 0, i, q, 0, i);
  }
  const gg = new THREE.BufferGeometry();
  gg.setAttribute("position", new THREE.Float32BufferAttribute(gl, 3));
  HG.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x3f9fc4, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending })));
  ROADS.forEach(([x, z, w, d]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.min(w, 34), Math.min(d, 34)),
      new THREE.MeshBasicMaterial({ color: 0x4fb4d8, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    HG.add(m);
  });
  const cb = cone(V(0, TY - 0.3, 0), V(0, TY + 11, 0), 11.2, 0x4fb8dc);
  cb.mesh.scale.set(1, 1, 1);
  scene.add(cb.mesh);
  const pl = new THREE.PointLight(0x7fdcff, 90, 40, 1.5);
  pl.position.set(0, TY + 5, 0);
  scene.add(pl);
  const fl = sp.map((p) => {
    const l = new THREE.PointLight(0xffffff, 0, 46, 1.4);
    l.position.copy(p).add(V(0, -4, 7));
    scene.add(l);
    return l;
  });
  scene.add(new THREE.HemisphereLight(0x4c6a80, 0x181410, 1.6));
  const at = (n, u = 0) =>
      topOf(n, u)
        .multiplyScalar(H)
        .add(V(0, TY, 0)),
    dev = at("Labs", 0.3),
    dk = at("Help desk", 0.3),
    sc = sp.map((p, i) => p.clone().add(V(0, -SZ[1] / 2 - 0.1, i === 1 ? 0.6 : 1.4))),
    B = 0xffa36b,
    scan = cone(sc[1], V(LX * H, TY, LZ * H), 2.7, 0xffc79a);
  scene.add(scan.mesh);
  const CL = (
    AP
      ? PLAN.holo
      : [
          ["Labs", "#ffd0c0"],
          ["Lobby", "#dff6ff"],
          ["Library", "#dff6ff"],
          ["Block B", "#dff6ff"],
          ["Help desk", "#dff6ff"],
        ]
  ).map(([n, c]) => ({ at: at(n, n === "Lobby" ? 1 : 0.4), text: n, up: 14, color: c, halo: "rgba(3,8,12,.75)" }));
  return {
    look: V(0, AP ? 11.6 : 10.9, -6),
    dist: AP ? 65 : 63,
    az: 0,
    el: AP ? 0.21 : 0.14,
    exposure: 1.2,
    bloom: [0.34, 0.45, 0.86],
    vignette: 0.5,
    sway: 0.1,
    grain: 0.025,
    paths: [
      { curve: arc(dev, sc[0], 5), color: 0xff3d1f, size: 3 },
      { curve: arc(sc[0], sc[1], -3, V(0, 0, 5)), color: B, size: 3 },
      null,
      { curve: arc(sc[1], sc[2], -3, V(0, 0, 5)), color: B, size: 3 },
      { curve: arc(sc[2], dk, 3), color: B, size: 3 },
      { curve: arc(dk, dev, 6), color: 0x4dffa6, size: 3 },
    ],
    update(s) {
      UT.value = s.k;
      const L = holo.Labs,
        p = s.bad ? 0.75 + 0.25 * Math.sin(s.k * 5.5) : 1,
        c = s.ok > s.bad ? 0x4dffa6 : 0xff3a1c;
      L.m.uniforms.uC.value.set(c);
      L.m.uniforms.uG.value = 2.4 * p;
      L.lm.color.set(c);
      L.lm.opacity = 1;
      const D = holo["Help desk"];
      D.m.uniforms.uC.value.set(0x7fdcff).lerp(new THREE.Color(0xffa04d), s.desk);
      D.m.uniforms.uG.value = (AP ? 0.6 : 1) + s.desk * 2;
      D.lm.color.set(s.desk > 0.3 ? 0xffc080 : 0xa8e8ff);
      HG.rotation.y = AP ? 0.3 : 0;
      cb.set(0.14, s.k);
      scan.set(s.scan * 1.3, s.k);
      [0, 1, 2].forEach((j) => {
        drawS(j, s.act[j], s.i > j + 1, s.k);
        fl[j].color.set(s.act[j] > 0.3 ? 0xff8a4c : 0x5fa8c8);
        fl[j].intensity = 70 + s.act[j] * 190;
      });
      drawW(s);
    },
    labels: () => CL,
  };
}
export const scenes = { night, orbit, layers, control };
window.CampusKit = {
  mount: (kind, canvas, overlay, onStep, font, assets) =>
    mount(
      canvas,
      overlay,
      (ctx) => {
        const [k, p] = kind.split("-");
        setPlan(p === "apu" ? APU : null);
        return scenes[k](ctx, assets);
      },
      onStep,
      font,
    ),
};
